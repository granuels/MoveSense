/**
 * page.tsx — the home page ("/"). It WIRES things together and holds no logic itself:
 *   useChessGame (brain)  →  ChessBoard (picture) + GamePanel (info & buttons)
 * Data flows DOWN as props (fen, history); user actions flow UP as callbacks
 * (onMove, onUndo). This one-way flow is the core React pattern.
 */
"use client";

import { ChessBoard } from "@/components/ChessBoard";
import { GamePanel } from "@/components/GamePanel";
import { useChessGame } from "@/hooks/useChessGame";
import { describeStatus } from "@/lib/chess/gameStatus";

export default function Home() {
  const game = useChessGame();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 md:p-8">
      <h1 className="text-2xl font-bold">MoveSense</h1>
      <div className="flex flex-col gap-6 md:flex-row md:items-start">
        <div className="w-full max-w-[560px]">
          {/* `!== null` converts "Move or null" into the true/false the board expects */}
          <ChessBoard fen={game.fen} onMove={(from, to) => game.makeMove(from, to) !== null} />
        </div>
        <GamePanel
          statusText={describeStatus(game.status)}
          history={game.history}
          onUndo={game.undo}
          onReset={game.reset}
        />
      </div>
    </main>
  );
}
