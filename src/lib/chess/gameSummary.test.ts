// Tests for accuracy, grade counts, turning points and the winning-chances graph.
import { describe, expect, it } from "vitest";
import type { Evaluation } from "@/lib/engine/PositionAnalyzer";
import type { MoveLabel } from "./classify";
import { findTurningPoints, moveAccuracy, summarizeSide, whiteWinChances } from "./gameSummary";
import type { MoveReview, PlayedMove } from "./review";

// Six made-up moves: positions are just labels with a side-to-move field.
const pos = (n: number) => `p${n} ${n % 2 === 0 ? "w" : "b"}`;
const moves: PlayedMove[] = Array.from({ length: 6 }, (_, i) => ({
  san: `m${i}`,
  uci: `u${i}`,
  color: i % 2 === 0 ? "w" : "b",
  before: pos(i),
  after: pos(i + 1),
}));
const review = (label: MoveLabel, winLoss: number): MoveReview => ({ label, winLoss, cpLoss: null, bestMove: "x", bestSan: "Best", hanging: [] });
const reviews: (MoveReview | null)[] = [
  review("best", 0), // W
  review("good", 2), // B
  review("blunder", 40), // W
  review("mistake", 12), // B
  review("inaccuracy", 6), // W
  null, // B, not graded yet
];
const evalCp = (cp: number): Evaluation => ({ score: { type: "cp", value: cp }, bestMove: null, pv: [], lines: [], depth: 14, final: true });
const evaluations = new Map(Array.from({ length: 7 }, (_, n) => [pos(n), evalCp(0)]));

describe("moveAccuracy", () => {
  it("is ~100% for a perfect move and falls as more chances are given away", () => {
    expect(moveAccuracy(0)).toBeCloseTo(100, 0);
    expect(moveAccuracy(10)).toBeCloseTo(63.6, 0);
    expect(moveAccuracy(100)).toBe(0); // never negative
  });
});

describe("summarizeSide", () => {
  it("counts each side's grades and averages its accuracy (graded moves only)", () => {
    const white = summarizeSide(moves, reviews, "w");
    expect(white.counts).toEqual({ best: 1, good: 0, inaccuracy: 1, mistake: 0, blunder: 1 });
    expect(white.moves).toBe(3);
    const expected = (moveAccuracy(0) + moveAccuracy(40) + moveAccuracy(6)) / 3;
    expect(white.accuracy).toBeCloseTo(expected, 1);
    expect(summarizeSide(moves, reviews, "b").moves).toBe(2);
    expect(summarizeSide([], [], "w").accuracy).toBeNull();
  });
});

describe("findTurningPoints", () => {
  it("keeps mistakes and blunders from both sides, in game order", () => {
    const points = findTurningPoints(moves, reviews, evaluations);
    expect(points.map((p) => [p.index, p.label, p.moveNumber, p.color])).toEqual([
      [2, "blunder", 2, "w"],
      [3, "mistake", 2, "b"],
    ]);
    expect(points[0]).toMatchObject({ san: "m2", bestSan: "Best", moverBefore: 50, moverAfter: 50 });
  });

  it("keeps only the biggest swings when there are too many", () => {
    const points = findTurningPoints(moves, reviews, evaluations, 1);
    expect(points.map((p) => p.index)).toEqual([2]);
  });
});

describe("whiteWinChances", () => {
  it("converts each position's score to White's view, null where not analysed", () => {
    const evals = new Map([
      ["a w", evalCp(0)],
      ["b b", { ...evalCp(0), score: { type: "mate" as const, value: 2 } }], // Black to move mates
    ]);
    expect(whiteWinChances(["a w", "b b", "c w"], evals)).toEqual([50, 0, null]);
  });
});
