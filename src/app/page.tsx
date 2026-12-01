/**
 * page.tsx — the home page ("/"). It WIRES things together and holds no logic itself:
 *   useChessGame (brain)  →  ChessBoard (picture) + PlayerBars + GamePanel
 * Data flows DOWN as props (fen, history, captured pieces); user actions flow
 * UP as callbacks (onMove, onUndo). This one-way flow is the core React pattern.
 *
 * LAYOUT (why it looks the way it does)
 * - One centred group, so the empty space is equal on both sides:
 *     header row   (brand left, tagline right — spans the group's full width)
 *     board column (player bar · board · player bar)  +  side panel
 * - The board's size lives in ONE CSS variable, --board, used as the board
 *   column's width. The panel stretches to the column's height, so the
 *   group's edges line up on every side.
 * - --board is the SMALLEST of a few limits, so the board is as big as
 *   possible without overflowing:
 *     phones:  screen width minus a margin
 *     md+:     screen width minus room for the panel,
 *              OR screen height minus room for the header + player bars,
 *              capped at 56rem (896px)
 */
"use client";

import { ChessBoard } from "@/components/ChessBoard";
import { GamePanel } from "@/components/GamePanel";
import { PlayerBar } from "@/components/PlayerBar";
import { useChessGame } from "@/hooks/useChessGame";
import { describeStatus } from "@/lib/chess/gameStatus";

export default function Home() {
  const game = useChessGame();
  const turn = game.status.kind === "playing" ? game.status.turn : null; // null = game over

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-6">
      <div className="flex flex-col gap-5 [--board:calc(100vw-2rem)] md:[--board:min(calc(100vw-26rem),calc(100dvh-12rem),56rem)]">
        <header className="flex items-baseline justify-between">
          <h1 className="text-xl font-semibold tracking-tight">MoveSense</h1>
          <p className="hidden text-sm text-zinc-500 sm:block">AI chess coach, grounded in Stockfish</p>
        </header>

        <div className="flex flex-col gap-6 md:flex-row">
          {/* Board column. Board shown from White's side, so Black's bar is on top. */}
          <div className="flex w-(--board) flex-col gap-2">
            <PlayerBar
              name="Black"
              color="b"
              captured={game.material.capturedByBlack}
              advantage={game.material.advantage}
              active={turn === "b"}
            />
            <ChessBoard
              fen={game.fen}
              // `!== null` converts "Move or null" into the true/false the board expects
              onMove={(from, to) => game.makeMove(from, to) !== null}
              getTargets={game.getTargets}
              lastMove={game.lastMove}
              checkSquare={game.checkSquare}
            />
            <PlayerBar
              name="White"
              color="w"
              captured={game.material.capturedByWhite}
              advantage={game.material.advantage}
              active={turn === "w"}
            />
          </div>

          <GamePanel
            className="w-(--board) md:w-80"
            statusText={describeStatus(game.status)}
            turn={turn}
            history={game.history}
            onUndo={game.undo}
            onReset={game.reset}
          />
        </div>
      </div>
    </main>
  );
}
