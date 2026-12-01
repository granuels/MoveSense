/**
 * ChessBoard.tsx — the visual board. Deliberately "dumb".
 *
 * It receives the position (fen) and a callback (onMove) from its parent and
 * nothing else. It does NOT know chess rules. When the user drops a piece it
 * just asks onMove("e2", "e4") and trusts the answer (true = allowed, false =
 * snap the piece back). Keeping it dumb means we could swap react-chessboard for
 * another board library later without touching any game logic.
 *
 * "use client" tells Next.js this component runs in the browser (it needs mouse
 * events / drag-and-drop), not on the server.
 */
"use client";

import { Chessboard } from "react-chessboard";

type Props = {
  fen: string;
  onMove: (from: string, to: string) => boolean;
  orientation?: "white" | "black";
};

export function ChessBoard({ fen, onMove, orientation = "white" }: Props) {
  return (
    <Chessboard
      options={{
        position: fen,
        boardOrientation: orientation,
        // react-chessboard calls this when a piece is dropped.
        // targetSquare is null if the piece was dropped off the board.
        onPieceDrop: ({ sourceSquare, targetSquare }) =>
          targetSquare ? onMove(sourceSquare, targetSquare) : false,
      }}
    />
  );
}
