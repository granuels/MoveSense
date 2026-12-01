/**
 * page.tsx — the home page ("/"): you vs Stockfish.
 * It WIRES things together and holds almost no logic itself:
 *
 *   useChessGame (the game: rules via chess.js)
 *   useBotOpponent (when it's the bot's turn: ask Stockfish, play its move)
 *   useGameAnalysis (a second, full-strength Stockfish: evaluates every
 *                    position → eval bar, best-move arrow, move grades)
 *   reviewGame (pure: evaluations → a grade for every move)
 *   useCoach (your latest move's facts → /api/coach → Claude's explanation)
 *        ↓ props                                         ↑ callbacks
 *   PlayerBar · EvalBar · ChessBoard · PlayerBar   +   GamePanel
 *                                    (MoveReviewCard + GameSettings inside)
 *
 * The only decisions made here are "game glue":
 * - who may move: you, only on your turn (the board blocks the bot's pieces);
 * - Undo takes back your move AND the bot's reply, so it's your turn again;
 * - choosing a side starts a new game and flips the board.
 *
 * LAYOUT (see Phase 1.5 in docs/LEARNING.md): one centred group; the board's
 * size is the CSS variable --board, the smallest of "fits the width" and
 * "fits the height". The eval bar sits beside the board, so its width
 * (1.75rem + gap) is reserved in that calculation.
 */
"use client";

import { useMemo, useState } from "react";
import { ChessBoard } from "@/components/ChessBoard";
import { EvalBar } from "@/components/EvalBar";
import { GamePanel } from "@/components/GamePanel";
import { GameSettings, type Settings } from "@/components/GameSettings";
import { MoveReviewCard } from "@/components/MoveReviewCard";
import { PlayerBar } from "@/components/PlayerBar";
import { useBotOpponent } from "@/hooks/useBotOpponent";
import { useCoach } from "@/hooks/useCoach";
import { useChessGame } from "@/hooks/useChessGame";
import { useGameAnalysis } from "@/hooks/useGameAnalysis";
import { describeStatus, type GameStatus } from "@/lib/chess/gameStatus";
import { reviewGame } from "@/lib/chess/review";
import { buildCoachFacts } from "@/lib/coach/facts";
import { uciToMove } from "@/lib/engine/uci";

export default function Home() {
  const game = useChessGame();
  const [settings, setSettings] = useState<Settings>({
    elo: 1200,
    playerColor: "w",
    showEval: true,
    showBestMove: false,
    coach: true,
  });

  const you = settings.playerColor;
  const bot = you === "w" ? "b" : "w";
  const sideToMove = game.fen.split(" ")[1] as "w" | "b"; // FEN field 2 = whose turn
  const playing = game.status.kind === "playing";
  const turn = playing ? sideToMove : null; // null = game over

  const { thinking } = useBotOpponent({ fen: game.fen, botToMove: turn === bot, elo: settings.elo, makeMove: game.makeMove });
  // Always on (not only when the hints are shown): move grading needs it.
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

  function changeSettings(changes: Partial<Settings>) {
    setSettings((s) => ({ ...s, ...changes }));
    if (changes.playerColor) game.reset(); // new side → new game
  }

  // Undo back to YOUR turn: if the bot moved last, take back its move and yours.
  const lastMover = sideToMove === "w" ? "b" : "w";
  const yourMovesMade = you === "w" ? Math.ceil(game.history.length / 2) : Math.floor(game.history.length / 2);
  function undo() {
    game.undo(Math.min(lastMover === bot ? 2 : 1, game.history.length));
  }

  const bestMoveArrow =
    settings.showBestMove && turn === you && analysis.bestMove ? [uciToMove(analysis.bestMove)] : [];
  const orientation = you === "w" ? "white" : "black";

  // Bars: the opponent sits at the top, you at the bottom (like every chess site).
  const bars = {
    bot: (
      <PlayerBar
        name="Stockfish"
        detail={String(settings.elo)}
        color={bot}
        captured={bot === "w" ? game.material.capturedByWhite : game.material.capturedByBlack}
        advantage={game.material.advantage}
        active={turn === bot}
        thinking={thinking}
      />
    ),
    you: (
      <PlayerBar
        name="You"
        color={you}
        captured={you === "w" ? game.material.capturedByWhite : game.material.capturedByBlack}
        advantage={game.material.advantage}
        active={turn === you}
      />
    ),
  };

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-6">
      <div className="flex flex-col gap-5 [--board:calc(100vw-4.25rem)] md:[--board:min(calc(100vw-28.5rem),calc(100dvh-12rem),56rem)]">
        <header className="flex items-baseline justify-between border-b border-rule pb-3">
          <h1 className="text-xl font-bold tracking-tight">MoveSense</h1>
          <p className="hidden text-[11px] font-medium uppercase tracking-[0.14em] text-muted sm:block">
            AI chess coach · grounded in Stockfish
          </p>
        </header>

        <div className="flex flex-col md:flex-row md:gap-8">
          <div className="flex flex-col gap-2">
            {bars.bot}
            <div className="flex gap-2">
              {settings.showEval && (
                <EvalBar score={analysis.score} orientation={orientation} result={resultOf(game.status)} />
              )}
              <div className="w-(--board)">
                <ChessBoard
                  fen={game.fen}
                  // `!== null` converts "Move or null" into the true/false the board expects
                  onMove={(from, to) => game.makeMove(from, to) !== null}
                  getTargets={game.getTargets}
                  lastMove={game.lastMove}
                  checkSquare={game.checkSquare}
                  movableColor={turn === you ? you : null}
                  arrows={bestMoveArrow}
                  orientation={orientation}
                />
              </div>
            </div>
            {bars.you}
          </div>

          <GamePanel
            className="md:w-80"
            statusText={statusText(game.status, you)}
            turn={turn}
            history={game.history}
            labels={reviews.map((r) => r?.label ?? null)}
            onUndo={undo}
            canUndo={yourMovesMade > 0}
            onReset={game.reset}
          >
            <MoveReviewCard
              move={yourLast === -1 ? null : { number: Math.floor(yourLast / 2) + 1, san: game.moves[yourLast].san, color: you }}
              review={lastReview}
              coach={coach}
            />
            <GameSettings settings={settings} onChange={changeSettings} />
          </GamePanel>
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

/** Game result for the eval bar, or undefined while the game is going. */
function resultOf(status: GameStatus): "1-0" | "0-1" | "½-½" | undefined {
  if (status.kind === "checkmate") return status.winner === "w" ? "1-0" : "0-1";
  if (status.kind === "draw") return "½-½";
  return undefined;
}
