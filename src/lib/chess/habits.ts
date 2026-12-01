/**
 * habits.ts — spots the mistakes a player keeps repeating.
 *
 * One blunder can be bad luck; doing the same thing again and again is a
 * HABIT, and habits are what a coach most wants to fix. After each of your
 * graded moves, detectHabits() checks four classic beginner habits:
 *
 *   hanging        – the move left one of your pieces free to be taken
 *                    (and Stockfish agrees it was a mistake or blunder)
 *   missed-capture – the opponent had an unprotected piece, Stockfish's best
 *                    move took it, and you played something else instead
 *   early-queen    – a queen move in your first 5 moves that Stockfish
 *                    didn't like (the queen gets chased and you lose time)
 *   late-castle    – your king still on its starting square at your 10th
 *                    move (castling gets your king to safety)
 *
 * Every rule is checked against Stockfish's grade where it can be, so a
 * "habit" is never flagged for a move that was actually fine.
 *
 * Counting across games (and saving in the browser) is useHabits' job; this
 * file only decides, for ONE move, which habits it shows. Pure. Tested in
 * habits.test.ts.
 */
import { Chess } from "chess.js";
import { findHangingPieces } from "./hanging";
import type { MoveReview, PlayedMove } from "./review";

export type HabitId = "hanging" | "missed-capture" | "early-queen" | "late-castle";

export const HABITS: Record<HabitId, { title: string; tip: string }> = {
  hanging: {
    title: "Leaving pieces unprotected",
    tip: "Before each move, check: can the piece I'm moving, or one it was guarding, be taken for free?",
  },
  "missed-capture": {
    title: "Missing free pieces",
    tip: "Before each move, look at every enemy piece: is any of them unprotected? Take it!",
  },
  "early-queen": {
    title: "Bringing the queen out too early",
    tip: "Bring out knights and bishops first. An early queen gets chased around and wastes moves.",
  },
  "late-castle": {
    title: "Not castling",
    tip: "Try to castle within your first 8–10 moves to tuck your king away safely.",
  },
};

const BAD = new Set(["mistake", "blunder"]);

/** Which habits does this move show? `moveIndex`: 0 = White's first move. */
export function detectHabits(move: PlayedMove, review: MoveReview, moveIndex: number): HabitId[] {
  const found: HabitId[] = [];
  const yourMoveNumber = Math.floor(moveIndex / 2) + 1;
  const enemy = move.color === "w" ? "b" : "w";

  if (BAD.has(review.label) && review.hanging.length > 0) found.push("hanging");

  if (BAD.has(review.label) && review.bestSan?.includes("x") && review.bestMove) {
    // Did the best move capture a piece that was unprotected (hanging) before your move?
    const target = review.bestMove.slice(2, 4);
    const free = findHangingPieces(move.before, enemy).some((h) => h.square === target);
    if (free && move.uci !== review.bestMove) found.push("missed-capture");
  }

  if (move.san.startsWith("Q") && yourMoveNumber <= 5 && review.label !== "best" && review.label !== "good") {
    found.push("early-queen");
  }

  if (yourMoveNumber === 10) {
    const kingHome = move.color === "w" ? "e1" : "e8";
    const piece = new Chess(move.after).get(kingHome as "e1");
    if (piece && piece.type === "k" && piece.color === move.color) found.push("late-castle");
  }

  return found;
}
