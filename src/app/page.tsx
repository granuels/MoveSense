/**
 * page.tsx — the home page ("/"): you vs Sir Gambit (Stockfish), with a coach.
 * It WIRES things together and holds almost no logic itself:
 *
 *   useChessGame    (the game: rules via chess.js)
 *   useBotOpponent  (when it's the bot's turn: ask Stockfish, play its move)
 *   useGameAnalysis (a second, full-strength Stockfish: evaluates every
 *                    position, top 3 lines; also checks "what if" moves)
 *   reviewGame      (pure: evaluations → a grade for every move)
 *   toCandidates    (pure: top 3 lines → "Your best moves")
 *   useCoach        (your latest move's facts → /api/coach → Claude's note)
 *   useChat         ("Ask the coach": question + memory + facts → /api/chat)
 *   detectHabits + useHabits (repeated mistakes, remembered across games)
 *
 * LAYOUT: three columns on wide screens (the `.play` grid in globals.css):
 *   [ ♞ logo              ]
 *   [ The Coach + chat    ]   [ players + eval bar + board ]   [ Game settings · Best moves ▾ · Moves · Habits ]
 * On phones the Game card is replaced by a "⚙ Settings" button next to the logo.
 * No full-width header: the logo row sits at the top of a column, so the
 * board can use the whole height of the screen. Phones stack everything.
 *
 * The decisions made here are "game glue": who may move, Undo going back
 * to your turn, Rewind & Retry, new games, which arrow to draw.
 */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BestMoves } from "@/components/BestMoves";
import { BrandNav } from "@/components/BrandNav";
import { ChessBoard } from "@/components/ChessBoard";
import { CoachPanel, type RetryState } from "@/components/CoachPanel";
import { EvalBar } from "@/components/EvalBar";
import { GameOverBanner } from "@/components/GameOverBanner";
import { GameSettingsButton, GameSettingsCard, type Settings } from "@/components/GameSettings";
import { HabitsCard } from "@/components/HabitsCard";
import { MoveList } from "@/components/MoveList";
import { PlayerBar } from "@/components/PlayerBar";
import { useBotOpponent } from "@/hooks/useBotOpponent";
import { useChat } from "@/hooks/useChat";
import { useChessGame } from "@/hooks/useChessGame";
import { useCoach } from "@/hooks/useCoach";
import { useGameAnalysis } from "@/hooks/useGameAnalysis";
import { clearHabits, recordHabits, useHabits, type FoundHabit } from "@/hooks/useHabits";
import { BOT_NAME } from "@/lib/bot";
import { toCandidates } from "@/lib/chess/candidates";
import type { MoveLabel } from "@/lib/chess/classify";
import { describeStatus, type GameStatus } from "@/lib/chess/gameStatus";
import { detectHabits, HABITS } from "@/lib/chess/habits";
import { reviewGame } from "@/lib/chess/review";
import { cleanLabel } from "@/lib/coach/safeText";
import { formatMoveList, type ChatRequest } from "@/lib/coach/chat";
import { buildCoachFacts } from "@/lib/coach/facts";
import { describeWhatIf, findMentionedMoves } from "@/lib/coach/whatif";
import { formatScore, uciToMove } from "@/lib/engine/uci";

// How bad each grade is (for "was the retry better?").
const RANK: Record<MoveLabel, number> = { best: 0, good: 1, inaccuracy: 2, mistake: 3, blunder: 4 };
const BAD_LABELS = new Set<MoveLabel>(["inaccuracy", "mistake", "blunder"]);


export default function Home() {
  const game = useChessGame();
  const [settings, setSettings] = useState<Settings>({
    elo: 1200,
    playerColor: "w",
    guided: true,
    coach: true,
  });
  // Games are numbered within this visit; the chat and habit keys use it.
  const [gameNumber, setGameNumber] = useState(1);
  const gameId = String(gameNumber);
  // Which "best move" the mouse is over, remembered WITH its position so it
  // can't point at a move from an earlier position.
  const [hovered, setHovered] = useState<{ fen: string; uci: string } | null>(null);
  // "Your best moves" is a dropdown, closed by default (see BestMoves.tsx).
  const [bestOpen, setBestOpen] = useState(false);
  // The final position whose game-over banner was closed ("Look at the board").
  const [bannerClosedAt, setBannerClosedAt] = useState<string | null>(null);
  // Rewind & Retry: the position you went back to, and the move you're retrying.
  const [retry, setRetry] = useState<{ fen: string; san: string; label: MoveLabel } | null>(null);

  const you = settings.playerColor;
  const bot = you === "w" ? "b" : "w";
  const sideToMove = game.fen.split(" ")[1] as "w" | "b"; // FEN field 2 = whose turn
  const playing = game.status.kind === "playing";
  const turn = playing ? sideToMove : null; // null = game over
  const yourTurn = turn === you;

  const { thinking } = useBotOpponent({ fen: game.fen, botToMove: turn === bot, elo: settings.elo, makeMove: game.makeMove });
  // Always on (even without guided play): move grading needs it.
  const analysis = useGameAnalysis(game.positions);
  // One grade per move (null while still being analysed). useMemo: only
  // recompute when the moves or the evaluations actually change.
  const reviews = useMemo(() => reviewGame(game.moves, analysis.evaluations), [game.moves, analysis.evaluations]);
  const yourLast = game.moves.findLastIndex((m) => m.color === you);
  const lastReview = yourLast === -1 ? null : reviews[yourLast];

  // ---- Habits: record every graded move of yours (idempotent, see useHabits) ----
  const { summary: habitSummary, occurrences: habitOccurrences, games: habitGames, visitKey } = useHabits();
  // Each occurrence is keyed "<game>:<move index>:<move>", so it's counted once.
  useEffect(() => {
    const found: FoundHabit[] = [];
    game.moves.forEach((m, i) => {
      const review = reviews[i];
      if (m.color !== you || !review) return;
      for (const habit of detectHabits(m, review, i)) found.push({ habit, localKey: `${gameId}:${i}:${m.uci}`, localGame: gameId, san: m.san });
    });
    recordHabits(found);
  }, [reviews, game.moves, you, gameId]);

  // If your last move repeats a habit, tell the coach how many times (counting
  // only OTHER moves, so the number doesn't change once this one is saved).
  let habitTitle: string | null = null;
  let habitTimes = 0;
  if (yourLast !== -1 && lastReview) {
    const key = `${visitKey}:${gameId}:${yourLast}:${game.moves[yourLast].uci}`;
    for (const id of detectHabits(game.moves[yourLast], lastReview, yourLast)) {
      const times = habitOccurrences.filter((o) => o.habit === id && o.key !== key).length + 1;
      if (times >= 2) {
        habitTitle = HABITS[id].title;
        habitTimes = times;
        break;
      }
    }
  }

  // ---- The coach's note on your latest move ----
  const coachFacts = useMemo(() => {
    if (yourLast === -1 || !lastReview) return null;
    const move = game.moves[yourLast];
    const before = analysis.evaluations.get(move.before);
    const after = analysis.evaluations.get(move.after);
    const habit = habitTitle ? { title: habitTitle, times: habitTimes } : null;
    return before && after ? buildCoachFacts(move, yourLast, lastReview, before, after, habit) : null;
  }, [yourLast, lastReview, game.moves, analysis.evaluations, habitTitle, habitTimes]);
  const coach = useCoach(coachFacts, settings.coach);

  // ---- Your best moves: Stockfish's top lines, once it's looked deep enough ----
  const current = analysis.evaluations.get(game.fen);
  const candidates = useMemo(
    () => (yourTurn && current && (current.final || current.depth >= 10) ? toCandidates(game.fen, current) : []),
    [yourTurn, current, game.fen],
  );
  const optionsState = !settings.guided ? "off" : !playing ? "over" : !yourTurn ? "waiting" : candidates.length === 0 ? "loading" : "ready";
  const gameOver = gameOverInfo(game.status, you, settings.elo, game.history.length);
  const gameOverText = gameOver ? cleanLabel(gameOver.detail, 80) : null; // the server only accepts clean labels
  // The hint arrow follows the Guided play switch (optionsState is "off"
  // when it's off): on = Stockfish's best move is drawn on your turn, whether
  // or not the "Your best moves" list is open. Hovering a listed option
  // swaps the arrow to that option.
  const highlighted =
    optionsState !== "ready" ? null : (candidates.find((c) => hovered?.fen === game.fen && c.uci === hovered.uci) ?? candidates[0]).uci;

  // ---- Ask the coach: build the fact sheet for a question ----
  const { evaluate } = analysis;
  const prepareChat = useCallback(
    async (question: string): Promise<ChatRequest["context"]> => {
      // Any move named in the question is checked by Stockfish first.
      const mentioned = findMentionedMoves(question, { instead: yourLast === -1 ? null : game.moves[yourLast].before, now: game.fen });
      const whatIfs = await Promise.all(
        mentioned.map(async (m) => {
          const [before, after] = await Promise.all([evaluate(m.fenBefore), evaluate(m.fenAfter)]);
          return describeWhatIf(m, before, after);
        }),
      );
      return {
        you,
        moves: formatMoveList(game.history),
        lastMove: coachFacts,
        options: candidates.map((c) => ({ san: c.san, score: formatScore(c.score), line: c.line })),
        whatIfs,
        habits: habitSummary.slice(0, 4).map((h) => ({ title: h.title, times: h.times })),
        gameOver: gameOverText,
      };
    },
    [yourLast, game.moves, game.fen, game.history, evaluate, you, coachFacts, candidates, habitSummary, gameOverText],
  );
  const chat = useChat(gameId, prepareChat);
  const suggestions = [
    ...(lastReview && BAD_LABELS.has(lastReview.label) ? ["Why was that a mistake?"] : []),
    ...(lastReview && lastReview.label !== "best" && lastReview.bestSan ? [`Why is ${lastReview.bestSan} better?`] : []),
    ...(yourTurn && yourLast !== -1 ? ["What should I do now?"] : []),
    ...(habitSummary.length > 0 ? ["How do I fix my habits?"] : []),
    ...(yourLast === -1 ? ["How should I start the game?", "What should I aim for?"] : []),
  ].slice(0, 3);

  // ---- Rewind & Retry ----
  let retryView: RetryState | null = null;
  if (retry) {
    if (game.fen === retry.fen) retryView = { firstSan: retry.san, firstLabel: retry.label, outcome: "waiting" };
    else if (yourLast !== -1 && game.moves[yourLast].before === retry.fen && lastReview) {
      const better = RANK[lastReview.label] < RANK[retry.label];
      retryView = { firstSan: retry.san, firstLabel: retry.label, outcome: better ? "better" : "not-better" };
    }
  }
  /** Go back to just before your move number `index` and try it again. */
  function retryFrom(index: number) {
    const move = game.moves[index];
    const label = reviews[index]?.label;
    if (!move || !label) return;
    game.undo(game.history.length - index);
    setRetry({ fen: move.before, san: move.san, label });
  }

  function startNewGame() {
    game.reset();
    setGameNumber((n) => n + 1);
    setRetry(null);
  }

  function changeSettings(changes: Partial<Settings>) {
    setSettings((s) => ({ ...s, ...changes }));
    if (changes.playerColor) startNewGame(); // new side → new game
  }

  function playOption(uci: string) {
    if (!yourTurn) return;
    const { from, to, promotion } = uciToMove(uci);
    game.makeMove(from, to, promotion);
  }

  // Undo back to YOUR turn: if the bot moved last, take back its move and yours.
  const lastMover = sideToMove === "w" ? "b" : "w";
  const yourMovesMade = you === "w" ? Math.ceil(game.history.length / 2) : Math.floor(game.history.length / 2);
  function undo() {
    game.undo(Math.min(lastMover === bot ? 2 : 1, game.history.length));
  }

  const orientation = you === "w" ? "white" : "black";

  return (
    <main className="mx-auto w-full max-w-[170rem] px-4 py-4 sm:px-6 sm:py-5">
      <div className="play">
        {/* Brand row: logo + Play/Review tabs (+ the settings button on phones). */}
        <BrandNav>
          <GameSettingsButton className="md:hidden" settings={settings} onChange={changeSettings} />
        </BrandNav>

        <CoachPanel
          className="[grid-area:coach]"
          statusText={statusText(game.status, you)}
          turn={turn}
          move={yourLast === -1 ? null : { number: Math.floor(yourLast / 2) + 1, san: game.moves[yourLast].san, color: you }}
          review={lastReview}
          coach={coach}
          retry={retryView}
          onRetry={() => yourLast !== -1 && retryFrom(yourLast)}
          chat={settings.coach ? { messages: chat.messages, busy: chat.busy, suggestions, onAsk: chat.ask } : null}
          onUndo={undo}
          canUndo={yourMovesMade > 0}
          onReset={startNewGame}
        />

        <div className="flex flex-col gap-3 [grid-area:board]">
          <PlayerBar
            name={BOT_NAME}
            detail={String(settings.elo)}
            color={bot}
            captured={bot === "w" ? game.material.capturedByWhite : game.material.capturedByBlack}
            advantage={game.material.advantage}
            active={turn === bot}
            thinking={thinking}
          />
          <div className="flex gap-3">
            {settings.guided && <EvalBar score={analysis.score} orientation={orientation} result={resultOf(game.status)} />}
            <div className="relative w-(--board)">
              {gameOver && bannerClosedAt !== game.fen && (
                <GameOverBanner {...gameOver} onNewGame={startNewGame} onClose={() => setBannerClosedAt(game.fen)} />
              )}
              <ChessBoard
                fen={game.fen}
                // `!== null` converts "Move or null" into the true/false the board expects
                onMove={(from, to) => game.makeMove(from, to) !== null}
                getTargets={game.getTargets}
                lastMove={game.lastMove}
                checkSquare={game.checkSquare}
                movableColor={yourTurn ? you : null}
                arrows={highlighted ? [uciToMove(highlighted)] : []}
                orientation={orientation}
              />
            </div>
          </div>
          <PlayerBar
            name="You"
            color={you}
            captured={you === "w" ? game.material.capturedByWhite : game.material.capturedByBlack}
            advantage={game.material.advantage}
            active={yourTurn}
          />
        </div>

        <div className="flex flex-col gap-3 [grid-area:side]">
          <GameSettingsCard className="hidden md:flex" settings={settings} onChange={changeSettings} />
          <BestMoves
            state={optionsState}
            candidates={candidates}
            highlighted={highlighted}
            open={bestOpen}
            onToggle={() => setBestOpen(!bestOpen)}
            onHover={(uci) => setHovered(uci ? { fen: game.fen, uci } : null)}
            onPlay={playOption}
            onTurnOn={() => changeSettings({ guided: true })}
          />
          <MoveList
            className="flex-1"
            history={game.history}
            labels={reviews.map((r) => r?.label ?? null)}
            canRetry={(i) => game.moves[i]?.color === you && BAD_LABELS.has(reviews[i]?.label ?? "best")}
            onRetry={retryFrom}
          />
          <HabitsCard summary={habitSummary} games={habitGames} onClear={clearHabits} />
        </div>
      </div>
    </main>
  );
}

/** Status line from YOUR point of view. */
function statusText(status: GameStatus, you: "w" | "b"): string {
  if (status.kind === "checkmate") return status.winner === you ? "Checkmate — you win!" : `Checkmate — ${BOT_NAME} wins`;
  if (status.kind === "draw") return describeStatus(status);
  if (status.turn !== you) return `${BOT_NAME} is thinking…`;
  return status.inCheck ? "Your move (in check!)" : "Your move";
}

/** What the game-over banner says, or null while the game is going. */
function gameOverInfo(status: GameStatus, you: "w" | "b", elo: number, plies: number) {
  const moves = Math.ceil(plies / 2);
  const inMoves = `in ${moves} move${moves === 1 ? "" : "s"}`;
  if (status.kind === "checkmate") {
    return status.winner === you
      ? { outcome: "win" as const, detail: `You checkmated ${BOT_NAME} (${elo}) ${inMoves}.` }
      : { outcome: "loss" as const, detail: `${BOT_NAME} (${elo}) checkmated you ${inMoves}. Undo and try another way!` };
  }
  if (status.kind === "draw") return { outcome: "draw" as const, detail: `${describeStatus(status)} after ${moves} moves.` };
  return null;
}

/** Game result for the eval bar, or undefined while the game is going. */
function resultOf(status: GameStatus): "1-0" | "0-1" | "½-½" | undefined {
  if (status.kind === "checkmate") return status.winner === "w" ? "1-0" : "0-1";
  if (status.kind === "draw") return "½-½";
  return undefined;
}
