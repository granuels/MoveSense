/**
 * review.ts — turns engine evaluations into a REVIEW of every move.
 *
 * For each move in the game it needs two finished evaluations: the
 * position before the move and the position after it. With those it asks:
 *   - classify.ts: how good was the move? (best … blunder, pawns lost)
 *   - Stockfish's top move in the "before" position, in readable notation
 *     ("Nf3" instead of "g1f3") so it can be shown and explained;
 *   - hanging.ts: did the move leave any of the mover's pieces hanging?
 * A move whose evaluations aren't finished yet gets `null` ("still analysing").
 *
 * This is the "facts layer" the AI coach (Phase 4) will be fed: the coach
 * gets these numbers and explains them; it never invents them.
 *
 * Pure functions. Tested in review.test.ts.
 */
import { Chess } from "chess.js";
import type { Evaluation } from "@/lib/engine/PositionAnalyzer";
import { uciToMove } from "@/lib/engine/uci";
import { classifyMove, type MoveClassification } from "./classify";
import { findHangingPieces, type HangingPiece } from "./hanging";

/** One move as it was played (filled in by useChessGame from chess.js history). */
export type PlayedMove = {
  san: string; // "Nf3" — standard notation, for people
  uci: string; // "g1f3" — engine notation, to compare with Stockfish's move
  color: "w" | "b"; // who played it
  before: string; // FEN before the move
  after: string; // FEN after the move
};

export type MoveReview = MoveClassification & {
  bestMove: string | null; // Stockfish's choice, UCI
  bestSan: string | null; // the same move in standard notation
  hanging: HangingPiece[]; // the mover's pieces left hanging after the move
};

/** UCI → SAN in a given position ("g1f3" → "Nf3"), or null if it isn't legal there. */
export function uciToSan(fen: string, uci: string): string | null {
  try {
    return new Chess(fen).move(uciToMove(uci)).san;
  } catch {
    return null;
  }
}

export function reviewMove(move: PlayedMove, before: Evaluation, after: Evaluation): MoveReview {
  return {
    ...classifyMove({ before: before.score, after: after.score, played: move.uci, best: before.bestMove }),
    bestMove: before.bestMove,
    bestSan: before.bestMove ? uciToSan(move.before, before.bestMove) : null,
    hanging: findHangingPieces(move.after, move.color),
  };
}

/** Review every move whose before/after evaluations are both finished. */
export function reviewGame(
  moves: PlayedMove[],
  evaluations: ReadonlyMap<string, Evaluation>,
): (MoveReview | null)[] {
  return moves.map((move) => {
    const before = evaluations.get(move.before);
    const after = evaluations.get(move.after);
    return before?.final && after?.final ? reviewMove(move, before, after) : null;
  });
}
