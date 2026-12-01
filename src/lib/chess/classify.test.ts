// Tests for classify.ts: grading a move from the scores before and after it.
// Remember: "before" is from the mover's view, "after" from the OPPONENT's.
import { describe, expect, it } from "vitest";
import { classifyMove, winPercent } from "./classify";

const cp = (value: number) => ({ type: "cp" as const, value });
const mate = (value: number) => ({ type: "mate" as const, value });
const grade = (before: ReturnType<typeof cp | typeof mate>, after: ReturnType<typeof cp | typeof mate>, played = "a2a3", best: string | null = "e2e4") =>
  classifyMove({ before, after, played, best });

describe("winPercent", () => {
  it("is 50 for an equal position and follows the Lichess curve", () => {
    expect(winPercent(cp(0))).toBe(50);
    expect(winPercent(cp(100))).toBeCloseTo(59.1, 1);
    expect(winPercent(cp(-300))).toBeCloseTo(24.9, 1);
  });
  it("treats mate scores as certain wins or losses", () => {
    expect(winPercent(mate(3))).toBe(100);
    expect(winPercent(mate(-2))).toBe(0);
    expect(winPercent(mate(0))).toBe(0); // side to move is already checkmated
  });
});

describe("classifyMove", () => {
  it("grades Stockfish's own top move as best", () => {
    expect(grade(cp(30), cp(-25), "e2e4", "e2e4").label).toBe("best");
  });

  it("grades by how much winning chance the move gave away", () => {
    expect(grade(cp(20), cp(-10)).label).toBe("good"); // lost 0.1 pawns
    expect(grade(cp(0), cp(100)).label).toBe("inaccuracy"); // lost a pawn (~9 points)
    expect(grade(cp(0), cp(150)).label).toBe("mistake"); // ~13.5 points
    expect(grade(cp(0), cp(300)).label).toBe("blunder"); // lost a piece (~25 points)
  });

  it("reports the centipawn loss (flipping the opponent's 'after' score)", () => {
    expect(grade(cp(0), cp(300)).cpLoss).toBe(300);
    expect(grade(cp(50), cp(-50)).cpLoss).toBe(0);
  });

  it("is lenient when you're far ahead: losing 3 pawns at +9 isn't a blunder", () => {
    const r = grade(cp(900), cp(-600)); // still +6 for the mover afterwards
    expect(r.cpLoss).toBe(300);
    expect(r.label).toBe("inaccuracy");
  });

  it("calls missing a forced mate a blunder (no centipawn loss when mates are involved)", () => {
    const r = grade(mate(2), cp(-100)); // had mate in 2, now only +1
    expect(r.label).toBe("blunder");
    expect(r.cpLoss).toBeNull();
  });

  it("never reports a negative loss when the move turns out better than expected", () => {
    const r = grade(cp(0), cp(-80));
    expect(r.winLoss).toBe(0);
    expect(r.cpLoss).toBe(0);
    expect(r.label).toBe("good");
  });

  it("delivering checkmate loses nothing", () => {
    expect(grade(mate(1), mate(0), "d8h4", null).winLoss).toBe(0);
  });
});
