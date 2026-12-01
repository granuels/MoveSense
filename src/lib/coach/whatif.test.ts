// Tests for whatif.ts: finding moves in a question, and judging them.
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import type { Evaluation } from "@/lib/engine/PositionAnalyzer";
import { describeWhatIf, findMentionedMoves, WhatIfFactSchema } from "./whatif";

const START = new Chess().fen();
const afterE4E5 = (() => {
  const c = new Chess();
  c.move("e4");
  c.move("e5");
  return c.fen();
})();
const evaluation = (cp: number, pv: string[]): Evaluation => ({
  score: { type: "cp", value: cp },
  bestMove: pv[0] ?? null,
  pv,
  lines: [],
  depth: 16,
  final: true,
});

describe("findMentionedMoves", () => {
  it("finds a move that was possible instead of the last one", () => {
    const [m] = findMentionedMoves("why not Nf3?", { instead: START, now: afterE4E5 });
    expect(m).toMatchObject({ san: "Nf3", when: "instead", mover: "w", uci: "g1f3" });
  });

  it("falls back to the current position when the move only fits there", () => {
    const [m] = findMentionedMoves("what about Bc4 now", { instead: START, now: afterE4E5 });
    expect(m).toMatchObject({ san: "Bc4", when: "now" });
  });

  it("accepts sloppy writing and ignores words and illegal moves", () => {
    const found = findMentionedMoves("is e4 or nf3 better than Qh5 and a9?", { instead: START, now: afterE4E5 });
    expect(found.map((m) => m.san)).toEqual(["e4", "Nf3"]); // max 2; "a9" isn't a square
  });

  it("finds nothing in a question without moves", () => {
    expect(findMentionedMoves("why was that bad?", { instead: START, now: afterE4E5 })).toEqual([]);
  });
});

describe("describeWhatIf", () => {
  it("grades the move and shows the opponent's reply from the player's view", () => {
    const [m] = findMentionedMoves("what about Qh5?", { instead: null, now: afterE4E5 });
    const fact = describeWhatIf(m, evaluation(30, ["g1f3"]), evaluation(40, ["b8c6", "f1c4"]));
    expect(fact).toMatchObject({
      san: "Qh5",
      when: "now",
      grade: "inaccuracy", // +0.30 → −0.40 for the player: ~6.4 winning-chance points
      evalForPlayer: "−0.40",
      bestSan: "Nf3",
      opponentReply: ["Nc6", "Bc4"],
      checkmate: false,
    });
    expect(WhatIfFactSchema.safeParse(fact).success).toBe(true);
  });
});
