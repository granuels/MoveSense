/**
 * ChessBoard.tsx — the visual board.
 *
 * It still does NOT know chess rules. It receives the position (fen) and asks
 * its parent two questions through callbacks:
 *   getTargets("e2")  → "where can this piece go?"  (to draw the dots)
 *   onMove("e2","e4") → "make this move" (true = done, false = snap back)
 * The answers come from chess.js via the useChessGame hook. So we could swap
 * react-chessboard for another board library without touching any game logic.
 *
 * WHAT IT ADDS ON TOP OF THE LIBRARY
 * - Selection: click a piece (or start dragging it) → dots on its legal
 *   squares, rings on squares where it would capture.
 * - Click-to-move: with a piece selected, click a dot to move there.
 * - Highlights: the last move's two squares, and a red glow on a king in check.
 * - movableColor: only that side's pieces can be picked up (null = nobody,
 *   e.g. while the computer is thinking).
 * - arrows: e.g. the engine's suggested move.
 *
 * WHERE THE SELECTION LIVES
 * "Which piece is selected" is pure screen state (the game doesn't care), so
 * it lives here with useState, not in the game hook. We store it TOGETHER
 * with the fen it was made in: after any move, undo or reset the fen changes,
 * so an old selection automatically stops counting. No cleanup code needed.
 *
 * "use client" tells Next.js this component runs in the browser (it needs mouse
 * events / drag-and-drop), not on the server.
 */
"use client";

import { useState, type CSSProperties } from "react";
import { Chessboard } from "react-chessboard";
import type { MoveTarget } from "@/hooks/useChessGame";
import * as theme from "./boardTheme";

type Props = {
  fen: string;
  onMove: (from: string, to: string) => boolean;
  getTargets: (square: string) => MoveTarget[];
  lastMove: { from: string; to: string } | null;
  checkSquare: string | null;
  movableColor: "w" | "b" | null; // whose pieces the user may move right now
  arrows?: { from: string; to: string }[];
  orientation?: "white" | "black";
};

export function ChessBoard({
  fen,
  onMove,
  getTargets,
  lastMove,
  checkSquare,
  movableColor,
  arrows = [],
  orientation = "white",
}: Props) {
  const [selection, setSelection] = useState<{ square: string; fen: string } | null>(null);
  const selected = selection?.fen === fen ? selection.square : null;
  const targets = selected ? getTargets(selected) : [];

  // Select a square only if the user may move right now and the square holds
  // a piece that can actually move. (getTargets only ever lists moves for the
  // side to move, so this also rules out picking up the opponent's pieces.)
  const select = (square: string) =>
    setSelection(movableColor && getTargets(square).length > 0 ? { square, fen } : null);

  function handleSquareClick(square: string) {
    if (selected && targets.some((t) => t.to === square)) {
      onMove(selected, square); // click-to-move
      setSelection(null);
    } else if (square === selected) {
      setSelection(null); // clicking the selected piece again deselects it
    } else {
      select(square); // select a new piece, or clear if the square can't move
    }
  }

  // Build the per-square styles. Later entries are spread over earlier ones,
  // so e.g. a capture ring can sit on top of a last-move tint.
  const squareStyles: Record<string, CSSProperties> = {};
  const add = (square: string, style: CSSProperties) => {
    squareStyles[square] = { ...squareStyles[square], ...style };
  };
  if (lastMove) {
    add(lastMove.from, theme.highlight.lastMove);
    add(lastMove.to, theme.highlight.lastMove);
  }
  if (checkSquare) add(checkSquare, theme.highlight.check);
  if (selected) add(selected, theme.highlight.selected);
  for (const t of targets) add(t.to, t.capture ? theme.highlight.capture : theme.highlight.target);

  return (
    // The frame (a paper edge + thin gold line, like the cards) goes on a wrapper div rather than the
    // library's boardStyle option: setting boardStyle REPLACES the library's
    // grid layout, so we'd have to copy its internals.
    <div className="overflow-hidden rounded-md ring-4 ring-card shadow-[0_0_0_5px_rgba(184,137,47,0.55),0_18px_40px_-20px_rgba(39,31,61,0.6)]">
      <Chessboard
        options={{
          position: fen,
          boardOrientation: orientation,
          // Look: colours and piece artwork come from boardTheme.tsx.
          pieces: theme.pieces,
          lightSquareStyle: theme.lightSquareStyle,
          darkSquareStyle: theme.darkSquareStyle,
          lightSquareNotationStyle: theme.lightSquareNotationStyle,
          darkSquareNotationStyle: theme.darkSquareNotationStyle,
          dropSquareStyle: theme.dropSquareStyle,
          draggingPieceStyle: theme.draggingPieceStyle,
          squareStyles,
          arrows: arrows.map((a) => ({ startSquare: a.from, endSquare: a.to, color: theme.bestMoveArrowColor })),
          // Only the user's own pieces, and only on their turn, can be dragged.
          canDragPiece: ({ piece }) => movableColor !== null && piece.pieceType[0] === movableColor,
          // Fires for clicks on empty squares AND on pieces.
          onSquareClick: ({ square }) => handleSquareClick(square),
          // Show the dots while a piece is being dragged, too.
          onPieceDrag: ({ square }) => square && select(square),
          onPieceDragCancel: () => setSelection(null),
          // react-chessboard calls this when a piece is dropped.
          // targetSquare is null if the piece was dropped off the board.
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            // Dropped back where it started: keep it selected (dots stay).
            if (targetSquare === sourceSquare) return false;
            setSelection(null);
            return targetSquare ? onMove(sourceSquare, targetSquare) : false;
          },
        }}
      />
    </div>
  );
}
