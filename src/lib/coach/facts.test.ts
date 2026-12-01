// Tests for facts.ts: the fact sheet must be correct, readable (SAN) and pass its own schema.
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import type { Evaluation } from "@/lib/engine/PositionAnalyzer";
import { reviewMove, type PlayedMove } from "@/lib/chess/review";
import { buildCoachFacts, CoachFactsSchema, lineToSan } from "./facts";

function play(...sans: string[]): PlayedMove[] {
  const chess = new Chess();
  return sans.map((san) => {
    const m = chess.move(san);
    return { san: m.san, uci: m.from + m.to + (m.promotion ?? ""), color: m.color, before: m.before, after: m.after };
  });
}
const evaluation = (cp: number, pv: string[]): Evaluation => ({
  score: { type: "cp", value: cp },
  bestMove: pv[0] ?? null,
  pv,
  lines: [],
  depth: 16,
  final: true,
});

describe("lineToSan", () => {
  it("converts an engine line into normal notation", () => {
    expect(lineToSan(new Chess().fen(), ["e2e4", "e7e5", "g1f3"])).toEqual(["e4", "e5", "Nf3"]);
  });
  it("stops at a move that doesn't fit the position", () => {
    expect(lineToSan(new Chess().fen(), ["e2e4", "e2e4"])).toEqual(["e4"]);
  });
});

describe("buildCoachFacts", () => {
  // 1. e4 e5 2. Ba6?? — the b7 pawn takes the bishop.
  const [, , ba6] = play("e4", "e5", "Ba6");
  const before = evaluation(30, ["g1f3", "b8c6", "f1b5"]);
  const after = evaluation(680, ["b7a6", "d2d4"]); // Black's view: +6.8
  const facts = buildCoachFacts(ba6, 2, reviewMove(ba6, before, after), before, after);

  it("describes the move from the mover's point of view, in SAN", () => {
    expect(facts).toMatchObject({
      moveNumber: 2,
      color: "w",
      san: "Ba6",
      grade: "blunder",
      cpLoss: 710,
      evalBefore: "+0.30",
      evalAfter: "−6.80", // flipped: +6.8 for Black = −6.8 for the mover
      bestSan: "Nf3",
      bestLine: ["Nf3", "Nc6", "Bb5"],
      opponentReply: ["bxa6", "d4"],
      hanging: [{ piece: "b", square: "a6", defended: false, attacker: "p" }],
      checkmate: false,
    });
  });

  it("produces a fact sheet that passes the server's schema", () => {
    expect(CoachFactsSchema.safeParse(facts).success).toBe(true);
  });

  it("notices checkmate", () => {
    const moves = play("f3", "e5", "g4", "Qh4#");
    const mate = moves[3];
    const b = evaluation(-500, ["d8h4"]);
    const a: Evaluation = { score: { type: "mate", value: 0 }, bestMove: null, pv: [], lines: [], depth: 0, final: true };
    const f = buildCoachFacts(mate, 3, reviewMove(mate, b, a), b, a);
    expect(f.checkmate).toBe(true);
    expect(CoachFactsSchema.safeParse(f).success).toBe(true); // the server must accept a checkmate too
    expect(CoachFactsSchema.safeParse(f).success).toBe(true); // the server must accept a checkmate too
    expect(CoachFactsSchema.safeParse(f).success).toBe(true); // the server must accept a checkmate too
    expect(f.evalAfter).toBe("mate delivered");
    expect(f.moveNumber).toBe(2);
    expect(f.color).toBe("b");
  });
});

describe("CoachFactsSchema", () => {
  it("rejects junk from the browser", () => {
    expect(CoachFactsSchema.safeParse({ san: "x" }).success).toBe(false);
    expect(CoachFactsSchema.safeParse(null).success).toBe(false);
  });
});
