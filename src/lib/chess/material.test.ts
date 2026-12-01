/**
 * Tests for material.ts: captured-piece lists and the material advantage.
 */
import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { getMaterialSummary } from "./material";

function play(moves: string[], fen?: string) {
  const chess = new Chess(fen);
  for (const m of moves) chess.move(m);
  return chess;
}

describe("getMaterialSummary", () => {
  it("starting position: nothing captured, material equal", () => {
    expect(getMaterialSummary(new Chess())).toEqual({ capturedByWhite: [], capturedByBlack: [], advantage: 0 });
  });

  it("records who took what, and the advantage after a pawn trade", () => {
    // 1.e4 d5 2.exd5 Qxd5 — White took a pawn, Black took a pawn back.
    const s = getMaterialSummary(play(["e4", "d5", "exd5", "Qxd5"]));
    expect(s).toEqual({ capturedByWhite: ["p"], capturedByBlack: ["p"], advantage: 0 });
  });

  it("shows a lead when one side wins material", () => {
    // 1.e4 e5 2.Nf3 d6 3.Nxe5 dxe5 — White gave a knight (3) for a pawn (1): Black +2.
    const s = getMaterialSummary(play(["e4", "e5", "Nf3", "d6", "Nxe5", "dxe5"]));
    expect(s.capturedByWhite).toEqual(["p"]);
    expect(s.capturedByBlack).toEqual(["n"]);
    expect(s.advantage).toBe(-2);
  });

  it("sorts captured pieces pawns-first, whatever order they were taken in", () => {
    // White's queen takes a rook, then a knight, then a pawn.
    const chess = play(["Qxd7", "Kg8", "Qxb5", "Kh8", "Qxb3"], "7k/3r4/8/1n6/3Q4/1p6/8/K7 w - - 0 1");
    expect(getMaterialSummary(chess)).toEqual({ capturedByWhite: ["p", "n", "r"], capturedByBlack: [], advantage: 9 });
  });

  it("counts promotion in the advantage even without a capture", () => {
    // Pawns only, then White promotes: +8 (queen 9 replaces pawn 1), nothing captured.
    const chess = play(["a8=Q"], "7k/P7/8/8/8/8/8/K7 w - - 0 1");
    expect(getMaterialSummary(chess)).toEqual({ capturedByWhite: [], capturedByBlack: [], advantage: 9 });
  });
});
