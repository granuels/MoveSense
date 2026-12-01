// Tests for hanging.ts, each on a tiny hand-made position (FEN).
import { describe, expect, it } from "vitest";
import { findHangingPieces } from "./hanging";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

describe("findHangingPieces", () => {
  it("finds nothing in the starting position", () => {
    expect(findHangingPieces(START, "w")).toEqual([]);
    expect(findHangingPieces(START, "b")).toEqual([]);
  });

  it("flags an attacked piece that nothing defends", () => {
    // White bishop c3, black knight d5 attacks it, no white defender.
    const fen = "4k3/8/8/3n4/8/2B5/8/4K3 w - - 0 1";
    expect(findHangingPieces(fen, "w")).toEqual([
      { square: "c3", piece: "b", color: "w", defended: false, cheapestAttacker: "n" },
    ]);
  });

  it("does not flag it once it's defended (knight takes bishop would only be a trade)", () => {
    // Same, but the white king on d2 defends c3: knight takes bishop is just a trade.
    expect(findHangingPieces("4k3/8/8/3n4/8/2B5/3K4/8 w - - 0 1", "w")).toEqual([]);
  });

  it("flags a defended piece attacked by a CHEAPER piece", () => {
    // White knight d5 defended by pawn e4, but attacked by black pawn e6.
    const fen = "4k3/8/4p3/3N4/4P3/8/8/4K3 w - - 0 1";
    expect(findHangingPieces(fen, "w")).toEqual([
      { square: "d5", piece: "n", color: "w", defended: true, cheapestAttacker: "p" },
    ]);
  });

  it("knows a king can only take undefended pieces", () => {
    // The black king d3 attacks the white rook e2, but the white king f1 defends it.
    expect(findHangingPieces("8/8/8/8/8/3k4/4R3/5K2 w - - 0 1", "w")).toEqual([]);
    // Without the defender, the rook is free for the king.
    expect(findHangingPieces("8/8/8/8/8/3k4/4R3/7K w - - 0 1", "w")[0]).toMatchObject({ square: "e2", cheapestAttacker: "k" });
  });

  it("lists the most valuable hanging piece first", () => {
    // Black knight d5 forks an undefended white queen (c3) and pawn (f4).
    const hanging = findHangingPieces("4k3/8/8/3n4/5P2/2Q5/8/4K3 w - - 0 1", "w");
    expect(hanging.map((h) => h.piece)).toEqual(["q", "p"]);
  });
});
