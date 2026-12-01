/**
 * page.tsx — the home page ("/"): you vs Stockfish, with a coach.
 * It WIRES things together and holds almost no logic itself:
 *
 *   useChessGame    (the game: rules via chess.js)
 *   useBotOpponent  (when it's the bot's turn: ask Stockfish, play its move)
 *   useGameAnalysis (a second, full-strength Stockfish: evaluates every
 *                    position, top 3 lines → eval bar, grades, your options)
 *   reviewGame      (pure: evaluations → a grade for every move)
 *   toCandidates    (pure: top 3 lines → "Your best moves")
 *   useCoach        (your latest move's facts → /api/coach → Claude)
 *
 * LAYOUT: three columns on wide screens (the `.play` grid in globals.css):
 *   [ The Coach ]   [ players + eval bar + board ]   [ Best moves · Moves · Settings ]
 * Medium screens: board on the left, coach + the rest stacked on the right.
 * Phones: everything stacked. The board's size is the CSS variable --board,
 * the largest square that fits beside the columns and within the height.
 *
 * The only decisions made here are "game glue": who may move, Undo going
 * back to your turn, choosing a side starting a new game, which arrow to draw.
 */
"use client";

import { useMemo, useState } from "react";
import { BestMoves } from "@/components/BestMoves";
import { ChessBoard } from "@/components/ChessBoard";
import { CoachPanel } from "@/components/CoachPanel";
import { EvalBar } from "@/components/EvalBar";
import { GameOverBanner } from "@/components/GameOverBanner";
import { GameSettings, type Settings } from "@/components/GameSettings";
import { MoveList } from "@/components/MoveList";
import { PlayerBar } from "@/components/PlayerBar";
import { useBotOpponent } from "@/hooks/useBotOpponent";
import { useChessGame } from "@/hooks/useChessGame";
import { useCoach } from "@/hooks/useCoach";
import { useGameAnalysis } from "@/hooks/useGameAnalysis";
import { toCandidates } from "@/lib/chess/candidates";
import { describeStatus, type GameStatus } from "@/lib/chess/gameStatus";
import { reviewGame } from "@/lib/chess/review";
import { buildCoachFacts } from "@/lib/coach/facts";
import { uciToMove } from "@/lib/engine/uci";

export default function Home() {
  const game = useChessGame();
  const [settings, setSettings] = useState<Settings>({
    elo: 1200,
    playerColor: "w",
    guided: true,
    coach: true,
  });
  // Which "best move" the mouse is over, remembered WITH its position so it
  // can't point at a move from an earlier position.
  const [hovered, setHovered] = useState<{ fen: string; uci: string } | null>(null);
  // The final position whose game-over banner was closed ("Look at the board").
  const [bannerClosedAt, setBannerClosedAt] = useState<string | null>(null);

  const you = settings.playerColor;
  const bot = you === "w" ? "b" : "w";
  const sideToMove = game.fen.split(" ")[1] as "w" | "b"; // FEN field 2 = whose turn
  const playing = game.status.kind === "playing";
  const turn = playing ? sideToMove : null; // null = game over

  const { thinking } = useBotOpponent({ fen: game.fen, botToMove: turn === bot, elo: settings.elo, makeMove: game.makeMove });
  // Always on (even without guided play): move grading needs it.
  const analysis = useGameAnalysis(game.positions);
  // One grade per move (null while still being analysed). useMemo: only
  // recompute when the moves or the evaluations actually change.
  const reviews = useMemo(() => reviewGame(game.moves, analysis.evaluations), [game.moves, analysis.evaluations]);
  const yourLast = game.moves.findLastIndex((m) => m.color === you);

  // The coach explains your latest move once Stockfish has graded it.
  const lastReview = yourLast === -1 ? null : reviews[yourLast];
  const coachFacts = useMemo(() => {
    if (yourLast === -1 || !lastReview) return null;
    const move = game.moves[yourLast];
    const before = analysis.evaluations.get(move.before);
    const after = analysis.evaluations.get(move.after);
    return before && after ? buildCoachFacts(move, yourLast, lastReview, before, after) : null;
  }, [yourLast, lastReview, game.moves, analysis.evaluations]);
  const coach = useCoach(coachFacts, settings.coach);

  // Your best moves: Stockfish's top lines for the current position, once it
  // has looked deep enough (depth 10+) that the list won't jump around.
  const current = analysis.evaluations.get(game.fen);
  const yourTurn = turn === you;
  const candidates = useMemo(
    () => (yourTurn && current && (current.final || current.depth >= 10) ? toCandidates(game.fen, current) : []),
    [yourTurn, current, game.fen],
  );
  const optionsState = !settings.guided
    ? "off"
    : !playing
      ? "over"
      : !yourTurn
        ? "waiting"
        : candidates.length === 0
          ? "loading"
          : "ready";
  const gameOver = gameOverInfo(game.status, you, settings.elo, game.history.length);
  const highlighted =
    optionsState !== "ready"
      ? null
      : (candidates.find((c) => hovered?.fen === game.fen && c.uci === hovered.uci) ?? candidates[0]).uci;

  function changeSettings(changes: Partial<Settings>) {
    setSettings((s) => ({ ...s, ...changes }));
    if (changes.playerColor) game.reset(); // new side → new game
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
    <main className="mx-auto flex min-h-dvh w-full max-w-[110rem] flex-col gap-5 px-6 py-5">
      <header className="flex items-center justify-between gap-4">
        <h1 className="flex items-center gap-2.5 font-display text-2xl font-bold tracking-wide">
          <span className="grid size-9 place-items-center rounded-full border border-gilt/60 bg-card text-xl text-accent shadow-sm">♞</span>
          MoveSense
        </h1>
        <p className="hidden font-display text-xs font-bold tracking-[0.2em] text-muted uppercase sm:block">
          A chess coach · grounded in Stockfish
        </p>
      </header>

      <div className="play">
        <CoachPanel
          className="[grid-area:coach]"
          statusText={statusText(game.status, you)}
          turn={turn}
          move={yourLast === -1 ? null : { number: Math.floor(yourLast / 2) + 1, san: game.moves[yourLast].san, color: you }}
          review={lastReview}
          coach={coach}
          onUndo={undo}
          canUndo={yourMovesMade > 0}
          onReset={game.reset}
        />

        <div className="flex flex-col gap-3 [grid-area:board]">
          <PlayerBar
            name="Stockfish"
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
                <GameOverBanner {...gameOver} onNewGame={game.reset} onClose={() => setBannerClosedAt(game.fen)} />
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

        <div className="flex flex-col gap-5 [grid-area:side]">
          <BestMoves
            state={optionsState}
            candidates={candidates}
            highlighted={highlighted}
            onHover={(uci) => setHovered(uci ? { fen: game.fen, uci } : null)}
            onPlay={playOption}
            onTurnOn={() => changeSettings({ guided: true })}
          />
          <MoveList className="flex-1" history={game.history} labels={reviews.map((r) => r?.label ?? null)} />
          <GameSettings settings={settings} onChange={changeSettings} />
        </div>
      </div>
    </main>
  );
}

/** Status line from YOUR point of view. */
function statusText(status: GameStatus, you: "w" | "b"): string {
  if (status.kind === "checkmate") return status.winner === you ? "Checkmate — you win!" : "Checkmate — Stockfish wins";
  if (status.kind === "draw") return describeStatus(status);
  if (status.turn !== you) return "Stockfish is thinking…";
  return status.inCheck ? "Your move (in check!)" : "Your move";
}

/** What the game-over banner says, or null while the game is going. */
function gameOverInfo(status: GameStatus, you: "w" | "b", elo: number, plies: number) {
  const moves = Math.ceil(plies / 2);
  const inMoves = `in ${moves} move${moves === 1 ? "" : "s"}`;
  if (status.kind === "checkmate") {
    return status.winner === you
      ? { outcome: "win" as const, detail: `You checkmated Stockfish (${elo}) ${inMoves}.` }
      : { outcome: "loss" as const, detail: `Stockfish (${elo}) checkmated you ${inMoves}. Undo and try another way!` };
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
