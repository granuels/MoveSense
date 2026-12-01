/**
 * candidates.ts — "what are my best moves here?" in human terms.
 *
 * Stockfish reports its top lines in engine notation from the side to move's
 * point of view (PositionAnalyzer asks for 3). This turns them into what the
 * "Your best moves" panel shows: rank, the move in normal notation (SAN), its
 * score for YOU, and the line Stockfish expects after it, also in SAN, so a
 * player can see the idea, not just the move.
 *
 * DUPLICATES: while Stockfish is still searching, its rank-2 and rank-3
 * lines can briefly be left over from a shallower depth and repeat a move
 * that is now rank 1. Each move is listed once (its best rank wins).
 *
 * Pure. Tested in candidates.test.ts.
 */
import type { Evaluation } from "@/lib/engine/PositionAnalyzer";
import type { Score } from "@/lib/engine/uci";
import { lineToSan } from "@/lib/coach/facts";

export type Candidate = {
  rank: number; // 1 = Stockfish's favourite
  uci: string; // to draw its arrow / play it
  san: string; // "Nf3"
  score: Score; // for the player to move (+ = good for you)
  line: string[]; // SAN, starting with the move itself: ["Nf3", "Nc6", "Bb5"]
};

export function toCandidates(fen: string, evaluation: Evaluation | undefined): Candidate[] {
  if (!evaluation) return [];
  const result: Candidate[] = [];
  for (const l of evaluation.lines) {
    const line = lineToSan(fen, l.pv);
    if (line.length === 0) continue; // a line that doesn't fit this position (shouldn't happen)
    if (result.some((c) => c.uci === l.pv[0])) continue; // already listed at a better rank
    result.push({ rank: result.length + 1, uci: l.pv[0], san: line[0], score: l.score, line });
  }
  return result;
}
