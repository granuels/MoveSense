/**
 * gameSummary.ts — turns a fully graded game into the numbers of a
 * post-game report: accuracy, grade counts, turning points and the
 * "who was winning" graph.
 *
 * ACCURACY (0–100%, the formula Lichess publishes)
 * Each move's accuracy comes from how many winning chances it gave away
 * (`winLoss`, 0–100, from classify.ts):
 *     accuracy = 103.1668 · e^(−0.04354 · winLoss) − 3.1669
 * Lose nothing → ~100%. Lose 10 points → ~64%. Lose 40 → ~15%. A player's
 * accuracy is the average over their moves. (Lichess also weights by how
 * sharp each position was; the plain average is close enough for a coach.)
 *
 * TURNING POINTS
 * The moves (by EITHER side) that swung the game: mistakes and blunders,
 * biggest swings first, at most 4, then put back in game order. Showing the
 * opponent's big mistakes matters too: a missed chance to punish one is a
 * lesson ("they left a piece hanging and you didn't take it").
 *
 * WHITE'S WINNING CHANCES (the graph)
 * One number per position, 0–100, from White's side (50 = equal), or null
 * where the analysis hasn't finished yet.
 *
 * Pure. Tested in gameSummary.test.ts.
 */
import type { Evaluation } from "@/lib/engine/PositionAnalyzer";
import { winPercent, type MoveLabel } from "./classify";
import type { MoveReview, PlayedMove } from "./review";

export type GradeCounts = Record<MoveLabel, number>;
export type SideSummary = { accuracy: number | null; counts: GradeCounts; moves: number };

export type TurningPoint = {
  index: number; // position in the move list (0 = White's first move)
  moveNumber: number;
  color: "w" | "b";
  san: string;
  label: MoveLabel;
  winLoss: number;
  bestSan: string | null;
  moverBefore: number; // the mover's winning chances before (0–100)
  moverAfter: number; // … and after the move
};

export const MAX_TURNING_POINTS = 4;

/** Lichess's per-move accuracy formula (see header). */
export function moveAccuracy(winLoss: number): number {
  const raw = 103.1668 * Math.exp(-0.04354 * winLoss) - 3.1669;
  return Math.min(100, Math.max(0, raw));
}

/** Grade counts and average accuracy for one side (graded moves only). */
export function summarizeSide(moves: PlayedMove[], reviews: (MoveReview | null)[], color: "w" | "b"): SideSummary {
  const counts: GradeCounts = { best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
  let total = 0;
  let graded = 0;
  moves.forEach((m, i) => {
    const r = reviews[i];
    if (m.color !== color || !r) return;
    counts[r.label]++;
    total += moveAccuracy(r.winLoss);
    graded++;
  });
  return { accuracy: graded > 0 ? Math.round((total / graded) * 10) / 10 : null, counts, moves: graded };
}

/** The moves that swung the game (see header). */
export function findTurningPoints(
  moves: PlayedMove[],
  reviews: (MoveReview | null)[],
  evaluations: ReadonlyMap<string, Evaluation>,
  max = MAX_TURNING_POINTS,
): TurningPoint[] {
  const points: TurningPoint[] = [];
  moves.forEach((m, i) => {
    const r = reviews[i];
    const before = evaluations.get(m.before);
    const after = evaluations.get(m.after);
    if (!r || !before || !after || (r.label !== "mistake" && r.label !== "blunder")) return;
    points.push({
      index: i,
      moveNumber: Math.floor(i / 2) + 1,
      color: m.color,
      san: m.san,
      label: r.label,
      winLoss: r.winLoss,
      bestSan: r.bestSan,
      moverBefore: Math.round(winPercent(before.score)),
      moverAfter: Math.round(100 - winPercent(after.score)),
    });
  });
  return points
    .sort((a, b) => b.winLoss - a.winLoss)
    .slice(0, max)
    .sort((a, b) => a.index - b.index);
}

/** White's winning chances (0–100) in every position, null = not analysed yet. */
export function whiteWinChances(positions: string[], evaluations: ReadonlyMap<string, Evaluation>): (number | null)[] {
  return positions.map((fen) => {
    const e = evaluations.get(fen);
    if (!e) return null;
    const mover = winPercent(e.score); // side to move's view
    return fen.split(" ")[1] === "w" ? mover : 100 - mover;
  });
}
