/**
 * Tests for gameStatus.ts.
 *
 * HOW THESE WORK: we set up a known position using a FEN string (a one-line
 * text description of a chess position), then check getGameStatus gives the
 * answer a human chess player would expect. Run with: npm test
 */
import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { describeStatus, getGameStatus } from "./gameStatus";

describe("getGameStatus", () => {
  it("starting position: White to move, not in check", () => {
    expect(getGameStatus(new Chess())).toEqual({ kind: "playing", turn: "w", inCheck: false });
  });

  it("detects checkmate (Fool's mate) and names the winner", () => {
    const chess = new Chess();
    for (const m of ["f3", "e5", "g4", "Qh4#"]) chess.move(m);
    expect(getGameStatus(chess)).toEqual({ kind: "checkmate", winner: "b" });
    expect(describeStatus(getGameStatus(chess))).toBe("Checkmate — Black wins");
  });

  it("detects stalemate", () => {
    // Black king on a8 has no legal moves but is not in check.
    const chess = new Chess("k7/2Q5/1K6/8/8/8/8/8 b - - 0 1");
    expect(getGameStatus(chess)).toEqual({ kind: "draw", reason: "stalemate" });
  });

  it("detects insufficient material (king vs king)", () => {
    const chess = new Chess("8/8/4k3/8/8/4K3/8/8 w - - 0 1");
    expect(getGameStatus(chess)).toEqual({ kind: "draw", reason: "insufficient material" });
  });

  it("reports check", () => {
    const chess = new Chess();
    for (const m of ["e4", "f6", "Qh5+"]) chess.move(m);
    expect(getGameStatus(chess)).toEqual({ kind: "playing", turn: "b", inCheck: true });
  });
});
