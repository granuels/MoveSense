/**
 * review/page.tsx — the "/review" page: bring in a game you played anywhere
 * (Lichess, Chess.com or a pasted PGN) and get a full review.
 *
 * HOW A REVIEW HAPPENS (data flow)
 *   1. ImportPanel → onLoad(pgn, username) → loadPgn (lib/import/pgn.ts)
 *      turns the PGN into moves + positions, the same shape a game played
 *      on the Play page has. The username tells us which side you were.
 *   2. useGameAnalysis analyses every position with Stockfish (quicker
 *      REVIEW_GO setting), the position on the board first, then the rest
 *      in game order.
 *   3. reviewGame grades each move as soon as both of its positions are
 *      done (same grading as the Play page).
 *   4. When EVERY move is graded: gameSummary.ts computes accuracy, grade
 *      counts and the turning points; report.ts builds the fact sheet and
 *      useReport streams Claude's write-up from /api/report.
 *   5. Ask the coach works on whichever position is on the board: the
 *      question goes to /api/chat with that position's facts and the
 *      game's turning points.
 *
 * LAYOUT: the same grid as the Play page:
 *   [ ♞ Play | Import & Review ]
 *   [ Game report + chat ]   [ players + board + ◀ ▶ ]   [ graph · summary · moves ]
 * Before a game is loaded, the left column is the import panel.
 *
 * Stepping through: ◀ ▶ buttons, the arrow keys (← → Home End), clicking
 * a move, a turning point or a point on the graph.
 */
"use client";

import { Chess, DEFAULT_POSITION } from "chess.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AdvantageGraph } from "@/components/AdvantageGraph";
import { BrandNav } from "@/components/BrandNav";
import { Card } from "@/components/Card";
import { ChessBoard } from "@/components/ChessBoard";
import { EvalBar } from "@/components/EvalBar";
import { ImportPanel } from "@/components/ImportPanel";
import { MoveList } from "@/components/MoveList";
import { PlayerBar } from "@/components/PlayerBar";
import { ReviewCoach } from "@/components/ReviewCoach";
import { ReviewSummary } from "@/components/ReviewSummary";
import { useChat } from "@/hooks/useChat";
import { useReport } from "@/hooks/useCoach";
import { useGameAnalysis } from "@/hooks/useGameAnalysis";
import { toCandidates } from "@/lib/chess/candidates";
import { findTurningPoints, summarizeSide, whiteWinChances } from "@/lib/chess/gameSummary";
import { detectHabits, HABITS, type HabitId } from "@/lib/chess/habits";
import { getMaterialSummary } from "@/lib/chess/material";
import { reviewGame, type PlayedMove } from "@/lib/chess/review";
import { formatMoveList, type ChatRequest } from "@/lib/coach/chat";
import { buildCoachFacts } from "@/lib/coach/facts";
import { buildReportFacts, reviewSummaryText } from "@/lib/coach/report";
import { cleanLabel } from "@/lib/coach/safeText";
import { describeWhatIf, findMentionedMoves } from "@/lib/coach/whatif";
import { REVIEW_GO } from "@/lib/engine/PositionAnalyzer";
import { formatScore, toWhitePov, uciToMove } from "@/lib/engine/uci";
import { colorOf, loadPgn, type GameResult, type LoadedGame } from "@/lib/import/pgn";

// Stable empty values (a new [] every render would restart the analysis effect).
const NO_POSITIONS: string[] = [];
const NO_MOVES: PlayedMove[] = [];
const BAD = new Set(["inaccuracy", "mistake", "blunder"]);

export default function ReviewPage() {
  const [loaded, setLoaded] = useState<{ game: LoadedGame; you: "w" | "b"; id: number } | null>(null);
  const [ply, setPly] = useState(0); // which position is on the board (0 = start)

  const positions = loaded?.game.positions ?? NO_POSITIONS;
  const moves = loaded?.game.moves ?? NO_MOVES;
  const history = loaded?.game.history ?? NO_POSITIONS;
  const last = Math.max(0, positions.length - 1);
  const fen = positions[ply] ?? DEFAULT_POSITION;
  const you = loaded?.you ?? "w";
  const opp = you === "w" ? "b" : "w";

  // ---- 2 + 3: analyse and grade ----
  const analysis = useGameAnalysis(positions, { go: REVIEW_GO, focus: loaded ? fen : undefined });
  const { evaluations, evaluate } = analysis;
  const reviews = useMemo(() => reviewGame(moves, evaluations), [moves, evaluations]);
  const done = positions.filter((f) => evaluations.get(f)?.final).length;
  const complete = loaded !== null && done === positions.length;
  const progress = { done, total: positions.length };

  // ---- 4: summary, turning points, report ----
  const sides = { w: summarizeSide(moves, reviews, "w"), b: summarizeSide(moves, reviews, "b") };
  // useMemo: the chat's prepare function depends on these, so they must stay
  // the SAME objects between renders unless the game really changed.
  const turningPoints = useMemo(() => (complete ? findTurningPoints(moves, reviews, evaluations) : []), [complete, moves, reviews, evaluations]);
  const habits = useMemo(() => (complete ? habitsIn(moves, reviews, you) : []), [complete, moves, reviews, you]);
  const chances = whiteWinChances(positions, evaluations);
  const reportFacts =
    complete && loaded
      ? buildReportFacts({ you, info: loaded.game.info, plies: moves.length, white: sides.w, black: sides.b, turningPoints, habits })
      : null;
  const report = useReport(reportFacts, true);

  // ---- The position on the board ----
  const moveIndex = ply - 1; // the move that led here (-1 = start)
  const move = moveIndex >= 0 ? moves[moveIndex] : null;
  const current = evaluations.get(fen);
  const board = useMemo(() => {
    const chess = new Chess(fen);
    const turn = chess.turn();
    const king = chess.inCheck() ? (chess.board().flat().find((p) => p?.type === "k" && p.color === turn)?.square ?? null) : null;
    return { turn, checkSquare: king, material: getMaterialSummary(chess) };
  }, [fen]);

  // ---- 5: Ask the coach, about the position on the board ----
  const prepareChat = useCallback(
    async (question: string): Promise<ChatRequest["context"]> => {
      const mentioned = findMentionedMoves(question, { instead: move?.before ?? null, now: fen });
      const whatIfs = await Promise.all(
        mentioned.map(async (m) => {
          const [before, after] = await Promise.all([evaluate(m.fenBefore), evaluate(m.fenAfter)]);
          return describeWhatIf(m, before, after);
        }),
      );
      const review = moveIndex >= 0 ? reviews[moveIndex] : null;
      const before = move ? evaluations.get(move.before) : undefined;
      const after = move ? evaluations.get(move.after) : undefined;
      const yourMove = move && move.color === you && review && before && after ? buildCoachFacts(move, moveIndex, review, before, after) : null;
      const now = evaluations.get(fen);
      const info = loaded?.game.info;
      return {
        you,
        moves: formatMoveList(history.slice(0, ply)),
        lastMove: yourMove,
        options: board.turn === you && now?.final ? toCandidates(fen, now).map((c) => ({ san: c.san, score: formatScore(c.score), line: c.line })) : [],
        whatIfs,
        habits: habits.slice(0, 4),
        gameOver: info ? resultForPlayer(info.result, you, you === "w" ? info.white : info.black, info.termination) : null,
        review: complete ? reviewSummaryText(turningPoints, you) : null,
      };
    },
    [move, fen, evaluate, moveIndex, reviews, evaluations, you, loaded, history, ply, board.turn, habits, complete, turningPoints],
  );
  const chat = useChat(String(loaded?.id ?? 0), prepareChat);
  const moveReview = moveIndex >= 0 ? reviews[moveIndex] : null;
  const suggestions = [
    ...(move && move.color === you && moveReview && BAD.has(moveReview.label) ? [`Why was ${move.san} a mistake?`, "What should I have played?"] : []),
    ...(move && move.color !== you && moveReview && BAD.has(moveReview.label) ? [`How could I punish ${move.san}?`] : []),
    ...(complete ? ["What was my biggest mistake?"] : []),
    "What's the plan here?",
  ].slice(0, 3);

  // ---- Loading a game ----
  function load(pgn: string, username: string | null): string | null {
    const result = loadPgn(pgn);
    if (!result.ok) return result.error;
    const side = username ? colorOf(result.game.info, username) : null;
    setLoaded((prev) => ({ game: result.game, you: side ?? "w", id: (prev?.id ?? 0) + 1 }));
    setPly(0);
    return null;
  }

  // Arrow keys step through the game (but not while typing in a box).
  useEffect(() => {
    if (!loaded) return;
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA");
      if (typing) return;
      const step = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity }[e.key];
      if (step === undefined) return;
      e.preventDefault();
      setPly((p) => Math.min(last, Math.max(0, p + step)));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [loaded, last]);

  const info = loaded?.game.info;
  const orientation = you === "w" ? "white" : "black";
  const score = current ? toWhitePov(current.score, board.turn) : null;
  const atEnd = loaded !== null && ply === last && info?.result !== "*";
  const name = (c: "w" | "b") => (c === "w" ? (info?.white ?? "White") : (info?.black ?? "Black"));
  const elo = (c: "w" | "b") => (c === "w" ? info?.whiteElo : info?.blackElo);

  return (
    <main className="mx-auto w-full max-w-[170rem] px-4 py-4 sm:px-6 sm:py-5">
      <div className={`play play-review ${loaded ? "" : "coach-first"}`}>
        <BrandNav />

        {/* Left: import panel, or the report + chat */}
        <div className="flex min-h-0 flex-col [grid-area:coach]">
          {loaded && info ? (
            <ReviewCoach
              className="flex-1"
              info={info}
              report={report}
              progress={progress}
              move={move ? { number: Math.floor(moveIndex / 2) + 1, color: move.color, san: move.san, mine: move.color === you } : null}
              review={moveReview}
              chat={{ messages: chat.messages, busy: chat.busy, suggestions, onAsk: chat.ask }}
              onNewGame={() => setLoaded(null)}
            />
          ) : (
            <ImportPanel onLoad={load} />
          )}
        </div>

        {/* Middle: the board */}
        <div className="flex flex-col gap-3 [grid-area:board]">
          <PlayerBar
            name={name(opp)}
            detail={elo(opp) ? String(elo(opp)) : undefined}
            color={opp}
            captured={opp === "w" ? board.material.capturedByWhite : board.material.capturedByBlack}
            advantage={board.material.advantage}
            active={loaded !== null && board.turn === opp}
          />
          <div className="flex gap-3">
            <EvalBar score={score} orientation={orientation} result={atEnd ? (info?.result === "1/2-1/2" ? "½-½" : (info?.result as "1-0" | "0-1")) : undefined} />
            <div className="relative w-(--board)">
              <ChessBoard
                fen={fen}
                onMove={() => false}
                getTargets={() => []}
                lastMove={move ? { from: move.uci.slice(0, 2), to: move.uci.slice(2, 4) } : null}
                checkSquare={board.checkSquare}
                movableColor={null}
                arrows={current?.bestMove && ply < last ? [uciToMove(current.bestMove)] : []}
                orientation={orientation}
              />
            </div>
          </div>
          <PlayerBar
            name={loaded ? `${name(you)} (you)` : "You"}
            detail={elo(you) ? String(elo(you)) : undefined}
            color={you}
            captured={you === "w" ? board.material.capturedByWhite : board.material.capturedByBlack}
            advantage={board.material.advantage}
            active={loaded !== null && board.turn === you}
          />
          <Stepper ply={ply} last={last} disabled={!loaded} onGo={setPly} />
        </div>

        {/* Right: graph, numbers, moves */}
        <div className="flex min-h-0 flex-col gap-3 [grid-area:side]">
          {loaded ? (
            <>
              <AdvantageGraph chances={chances} history={history} turningPoints={turningPoints} ply={ply} onSelect={setPly} />
              <ReviewSummary
                progress={progress}
                you={sides[you]}
                opponent={sides[opp]}
                youColor={you}
                onSwapSides={() => setLoaded((l) => (l ? { ...l, you: l.you === "w" ? "b" : "w" } : l))}
                turningPoints={turningPoints}
                selected={moveIndex}
                onSelect={(i) => setPly(i + 1)}
              />
              <MoveList className="flex-1" history={history} labels={reviews.map((r) => r?.label ?? null)} current={moveIndex} onSelect={(i) => setPly(i + 1)} />
            </>
          ) : (
            <HowItWorks />
          )}
        </div>
      </div>
    </main>
  );
}

/** ⏮ ◀ "Move 12 / 38" ▶ ⏭ */
function Stepper({ ply, last, disabled, onGo }: { ply: number; last: number; disabled: boolean; onGo: (ply: number) => void }) {
  const btn = "grid h-8 w-10 place-items-center rounded-md border border-gilt/50 bg-card text-sm text-accent transition hover:bg-wash disabled:opacity-40";
  return (
    <div className="flex items-center justify-center gap-2">
      <button className={btn} disabled={disabled || ply === 0} onClick={() => onGo(0)} aria-label="First move">⏮</button>
      <button className={btn} disabled={disabled || ply === 0} onClick={() => onGo(ply - 1)} aria-label="Previous move">◀</button>
      <span className="w-32 text-center text-sm text-muted tabular-nums">
        {disabled ? "No game yet" : ply === 0 ? "Start" : `Move ${Math.ceil(ply / 2)} of ${Math.ceil(last / 2)}`}
      </span>
      <button className={btn} disabled={disabled || ply === last} onClick={() => onGo(ply + 1)} aria-label="Next move">▶</button>
      <button className={btn} disabled={disabled || ply === last} onClick={() => onGo(last)} aria-label="Last move">⏭</button>
    </div>
  );
}

/** Shown on the right before a game is loaded. */
function HowItWorks() {
  const steps = [
    ["Bring a game", "From Lichess, Chess.com, or any PGN."],
    ["Every move graded", "Stockfish checks each move: best, good, ?!, ?, ??."],
    ["Turning points", "The moments the game was won or lost, on a graph."],
    ["Your report", "The coach sums it up and answers your questions."],
  ];
  return (
    <Card title="How It Works">
      <ol className="flex flex-col gap-3 px-5 pt-2 pb-5">
        {steps.map(([title, text], i) => (
          <li key={title} className="flex gap-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full border border-gilt/70 font-display text-[11px] font-bold text-gilt">
              {["I", "II", "III", "IV"][i]}
            </span>
            <span>
              <b className="block text-sm">{title}</b>
              <span className="text-sm text-muted">{text}</span>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/**
 * The result from the PLAYER's side, with their name, e.g.
 * "the player (Hikaru) won: Hikaru won by resignation". The site's own
 * wording names people, and without saying which name is the player the
 * coach once took "Hikaru won by resignation" to mean the opponent resigned.
 */
function resultForPlayer(result: GameResult, you: "w" | "b", name: string, termination: string | null): string {
  const won = (result === "1-0" && you === "w") || (result === "0-1" && you === "b");
  const outcome = result === "1/2-1/2" ? "it was a draw" : result === "*" ? "unfinished" : won ? "won" : "lost";
  return cleanLabel(`the player (${name.slice(0, 25)}) ${outcome}${termination ? `: ${termination}` : ""}`, 80);
}

/** Which habits YOUR moves showed in this game, most frequent first. */
function habitsIn(moves: PlayedMove[], reviews: ReturnType<typeof reviewGame>, you: "w" | "b") {
  const counts = new Map<HabitId, number>();
  moves.forEach((m, i) => {
    const r = reviews[i];
    if (m.color !== you || !r) return;
    for (const h of detectHabits(m, r, i)) counts.set(h, (counts.get(h) ?? 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id, times]) => ({ title: HABITS[id].title, times }));
}
