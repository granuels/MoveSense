// Tests for candidates.ts: engine lines → readable options for the player.
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import type { Evaluation } from "@/lib/engine/PositionAnalyzer";
import { toCandidates } from "./candidates";

const START = new Chess().fen();
const cp = (value: number) => ({ type: "cp" as const, value });

function evaluation(lines: { cp: number; pv: string[] }[]): Evaluation {
  return {
    score: cp(lines[0].cp),
    bestMove: lines[0].pv[0],
    pv: lines[0].pv,
    lines: lines.map((l) => ({ score: cp(l.cp), pv: l.pv })),
    depth: 14,
    final: true,
  };
}

describe("toCandidates", () => {
  it("turns each engine line into a ranked option in normal notation", () => {
    const ev = evaluation([
      { cp: 30, pv: ["e2e4", "e7e5", "g1f3"] },
      { cp: 25, pv: ["d2d4", "d7d5"] },
      { cp: 20, pv: ["g1f3"] },
    ]);
    expect(toCandidates(START, ev)).toEqual([
      { rank: 1, uci: "e2e4", san: "e4", score: cp(30), line: ["e4", "e5", "Nf3"] },
      { rank: 2, uci: "d2d4", san: "d4", score: cp(25), line: ["d4", "d5"] },
      { rank: 3, uci: "g1f3", san: "Nf3", score: cp(20), line: ["Nf3"] },
    ]);
  });

  it("lists each move once, keeping its best rank", () => {
    const ev = evaluation([
      { cp: 30, pv: ["e2e4", "e7e5"] },
      { cp: 28, pv: ["e2e4", "c7c5"] }, // left over from a shallower depth
      { cp: 20, pv: ["d2d4"] },
    ]);
    expect(toCandidates(START, ev).map((c) => [c.rank, c.san])).toEqual([
      [1, "e4"],
      [2, "d4"],
    ]);
  });

  it("returns nothing until the position has been analysed", () => {
    expect(toCandidates(START, undefined)).toEqual([]);
  });

  it("skips a line that doesn't fit the position", () => {
    const ev = evaluation([{ cp: 30, pv: ["e2e4"] }, { cp: 0, pv: ["e7e5"] }]); // e7e5 is Black's move
    expect(toCandidates(START, ev).map((c) => c.san)).toEqual(["e4"]);
  });
});
