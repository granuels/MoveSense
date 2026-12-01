/**
 * material.ts — "who has taken what, and who is ahead in material?"
 * Powers the captured-pieces rows above and below the board (like chess.com).
 *
 * TWO DIFFERENT QUESTIONS, TWO DIFFERENT SOURCES
 * 1. WHICH pieces were captured → read from the move history. chess.js records
 *    a `captured` field on every capturing move, so we just collect those.
 * 2. WHO IS AHEAD, and by how much → count the material still ON THE BOARD.
 *    Why not just compare the captured lists? Promotion: a pawn that becomes a
 *    queen adds 8 points of material without capturing anything. Counting the
 *    board is always right.
 *
 * Point values are the standard teaching values: pawn 1, knight 3, bishop 3,
 * rook 5, queen 9 (the king is never captured, so it counts 0).
 *
 * Pure functions (no React) → easy to unit-test (material.test.ts).
 */
import type { Chess, PieceSymbol } from "chess.js";

export const PIECE_VALUES: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export type MaterialSummary = {
  capturedByWhite: PieceSymbol[]; // BLACK pieces that White has taken
  capturedByBlack: PieceSymbol[]; // WHITE pieces that Black has taken
  advantage: number; // > 0 White is ahead, < 0 Black is ahead, 0 equal
};

// Display order inside a row: pawns first, then knights, bishops, rooks, queen.
const ORDER: PieceSymbol[] = ["p", "n", "b", "r", "q"];
const byDisplayOrder = (a: PieceSymbol, b: PieceSymbol) => ORDER.indexOf(a) - ORDER.indexOf(b);

export function getMaterialSummary(chess: Chess): MaterialSummary {
  const capturedByWhite: PieceSymbol[] = [];
  const capturedByBlack: PieceSymbol[] = [];
  for (const move of chess.history({ verbose: true })) {
    if (move.captured) (move.color === "w" ? capturedByWhite : capturedByBlack).push(move.captured);
  }

  let advantage = 0;
  for (const row of chess.board()) {
    for (const square of row) {
      if (square) advantage += square.color === "w" ? PIECE_VALUES[square.type] : -PIECE_VALUES[square.type];
    }
  }

  return {
    capturedByWhite: capturedByWhite.sort(byDisplayOrder),
    capturedByBlack: capturedByBlack.sort(byDisplayOrder),
    advantage,
  };
}
