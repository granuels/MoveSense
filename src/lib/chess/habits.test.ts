// Tests for habits.ts: each habit is spotted on a real move, and never on a fine one.
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import type { Evaluation } from "@/lib/engine/PositionAnalyzer";
import { detectHabits } from "./habits";
import { reviewMove, type PlayedMove } from "./review";

function play(...sans: string[]): PlayedMove[] {
  const chess = new Chess();
  return sans.map((san) => {
    const m = chess.move(san);
    return { san: m.san, uci: m.from + m.to + (m.promotion ?? ""), color: m.color, before: m.before, after: m.after };
  });
}
const ev = (cp: number, best: string | null): Evaluation => ({
  score: { type: "cp", value: cp },
  bestMove: best,
  pv: best ? [best] : [],
  lines: [],
  depth: 16,
  final: true,
});

describe("detectHabits", () => {
  it("spots a piece left unprotected (a blunder)", () => {
    const moves = play("e4", "e5", "Ba6");
    const review = reviewMove(moves[2], ev(30, "g1f3"), ev(600, "b7a6"));
    expect(detectHabits(moves[2], review, 2)).toEqual(["hanging"]);
  });

  it("spots a missed free piece", () => {
    // 1. e4 e5 2. Nf3 Qh4?? — the queen is free (Nxh4) but White plays d3 instead.
    const moves = play("e4", "e5", "Nf3", "Qh4", "d3");
    const review = reviewMove(moves[4], ev(800, "f3h4"), ev(-50, "h4e4"));
    expect(detectHabits(moves[4], review, 4)).toContain("missed-capture");
  });

  it("spots an early queen move that Stockfish didn't like", () => {
    const moves = play("e4", "e5", "Qh5");
    const review = reviewMove(moves[2], ev(30, "g1f3"), ev(60, "b8c6")); // inaccuracy
    expect(detectHabits(moves[2], review, 2)).toEqual(["early-queen"]);
  });

  it("doesn't flag an early queen move that was actually good", () => {
    const moves = play("e4", "d5", "exd5", "Qxd5");
    const review = reviewMove(moves[3], ev(-20, "d8d5"), ev(25, "b1c3")); // best
    expect(detectHabits(moves[3], review, 3)).toEqual([]);
  });

  it("spots an uncastled king at move 10", () => {
    const moves = play("a3", "a6", "b3", "b6", "c3", "c6", "d3", "d6", "h3", "h6", "g3", "g6", "f3", "f6", "a4", "a5", "b4", "b5", "c4");
    const tenth = moves[18]; // White's 10th move
    const review = reviewMove(tenth, ev(0, "c3c4"), ev(0, null));
    expect(detectHabits(tenth, review, 18)).toContain("late-castle");
  });

  it("finds nothing for a good developing move", () => {
    const moves = play("e4", "e5", "Nf3");
    const review = reviewMove(moves[2], ev(30, "g1f3"), ev(-30, "b8c6"));
    expect(detectHabits(moves[2], review, 2)).toEqual([]);
  });
});
