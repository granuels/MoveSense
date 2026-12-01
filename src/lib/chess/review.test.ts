// Tests for review.ts: combining evaluations, grades, best move and hanging pieces.
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import type { Evaluation } from "@/lib/engine/PositionAnalyzer";
import { reviewGame, uciToSan, type PlayedMove } from "./review";

/** Play SAN moves from the start and describe them the way useChessGame does. */
function play(...sans: string[]): PlayedMove[] {
  const chess = new Chess();
  return sans.map((san) => {
    const m = chess.move(san);
    return { san: m.san, uci: m.from + m.to + (m.promotion ?? ""), color: m.color, before: m.before, after: m.after };
  });
}
const evaluation = (cp: number, bestMove: string | null, final = true): Evaluation => ({
  score: { type: "cp", value: cp },
  bestMove,
  pv: bestMove ? [bestMove] : [],
  lines: [],
  depth: 16,
  final,
});

describe("uciToSan", () => {
  it("turns engine notation into standard notation", () => {
    expect(uciToSan(new Chess().fen(), "g1f3")).toBe("Nf3");
    expect(uciToSan(new Chess().fen(), "e2e5")).toBeNull(); // illegal
  });
});

describe("reviewGame", () => {
  // 1. e4 e5 2. Qh5 Nf6?? (Black ignores the threat to e5/f7; scores are made up for the test)
  const moves = play("e4", "e5", "Qh5", "Nf6");

  it("grades each move once both of its positions are finished", () => {
    const evals = new Map<string, Evaluation>([
      [moves[0].before, evaluation(30, "e2e4")], // start: e4 is best
      [moves[1].before, evaluation(-30, "e7e5")], // after 1.e4 (Black to move)
      [moves[2].before, evaluation(30, "g1f3")], // after 1...e5: Nf3 is best
      [moves[3].before, evaluation(-20, "b8c6")], // after 2.Qh5 (Black's view)
      [moves[3].after, evaluation(500, "h5e5")], // after 2...Nf6?? (White's view: +5)
    ]);
    const [e4, e5, qh5, nf6] = reviewGame(moves, evals);
    expect(e4?.label).toBe("best");
    expect(e5?.label).toBe("best");
    expect(qh5?.label).toBe("good"); // 0.3 → 0.2: fine, but not best
    expect(qh5?.bestSan).toBe("Nf3");
    expect(nf6?.label).toBe("blunder");
    expect(nf6?.cpLoss).toBe(480);
    expect(nf6?.bestSan).toBe("Nc6");
  });

  it("returns null while an evaluation is missing or still running", () => {
    const evals = new Map<string, Evaluation>([
      [moves[0].before, evaluation(30, "e2e4")],
      [moves[0].after, evaluation(-30, "e7e5", false)], // still searching
    ]);
    expect(reviewGame(moves, evals)).toEqual([null, null, null, null]);
  });

  it("reports pieces the move left hanging", () => {
    // 1. e4 e5 2. Ba6?? puts the bishop where the b7 pawn can take it.
    const [, , ba6] = play("e4", "e5", "Ba6");
    const evals = new Map<string, Evaluation>([
      [ba6.before, evaluation(30, "g1f3")],
      [ba6.after, evaluation(300, "b7a6")],
    ]);
    const [review] = reviewGame([ba6], evals);
    expect(review?.label).toBe("blunder");
    expect(review?.hanging).toEqual([
      { square: "a6", piece: "b", color: "w", defended: false, cheapestAttacker: "p" },
    ]);
  });
});
