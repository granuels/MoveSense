/**
 * Tests for uci.ts, using real lines copied from Stockfish 19's output.
 */
import { describe, expect, it } from "vitest";
import { formatScore, parseBestMove, parseInfo, toWhitePov, uciToMove, whiteBarPercent } from "./uci";

describe("parseInfo", () => {
  it("reads depth, multipv, score and pv from a real engine line", () => {
    const line =
      "info depth 12 seldepth 19 multipv 1 score cp 22 nodes 117147 nps 636668 hashfull 33 time 184 pv d2d4 e5d4 f3d4";
    expect(parseInfo(line)).toEqual({ depth: 12, multipv: 1, score: { type: "cp", value: 22 }, pv: ["d2d4", "e5d4", "f3d4"] });
  });

  it("reads mate scores (negative = the side to move is getting mated)", () => {
    expect(parseInfo("info depth 5 score mate -2 pv e8e7 d1h5")?.score).toEqual({ type: "mate", value: -2 });
  });

  it("defaults multipv to 1 when the engine leaves it out", () => {
    expect(parseInfo("info depth 3 score cp -40 pv e7e5")?.multipv).toBe(1);
  });

  it("ignores lines without a score, and partial (bound) scores", () => {
    expect(parseInfo("info string NNUE evaluation using nn-xyz.nnue")).toBeNull();
    expect(parseInfo("info depth 9 currmove e2e4 currmovenumber 1")).toBeNull();
    expect(parseInfo("info depth 10 score cp 30 lowerbound nodes 5 pv e2e4")).toBeNull();
    expect(parseInfo("readyok")).toBeNull();
  });
});

describe("parseBestMove / uciToMove", () => {
  it("extracts the move, ignoring the ponder move", () => {
    expect(parseBestMove("bestmove d2d4 ponder e5d4")).toBe("d2d4");
  });
  it("returns null when there is no move (game over)", () => {
    expect(parseBestMove("bestmove (none)")).toBeNull();
    expect(parseBestMove("info depth 1")).toBeNull();
  });
  it("splits a promotion move", () => {
    expect(uciToMove("e7e8q")).toEqual({ from: "e7", to: "e8", promotion: "q" });
    expect(uciToMove("g1f3")).toEqual({ from: "g1", to: "f3", promotion: undefined });
  });
});

describe("score helpers", () => {
  it("flips the score to White's view only when Black is to move", () => {
    expect(toWhitePov({ type: "cp", value: 50 }, "w")).toEqual({ type: "cp", value: 50 });
    expect(toWhitePov({ type: "cp", value: 50 }, "b")).toEqual({ type: "cp", value: -50 });
    expect(toWhitePov({ type: "mate", value: 3 }, "b")).toEqual({ type: "mate", value: -3 });
  });

  it("maps scores onto the bar: equal = 50%, winning → near the ends, mate = full", () => {
    expect(whiteBarPercent({ type: "cp", value: 0 })).toBe(50);
    expect(whiteBarPercent({ type: "cp", value: 300 })).toBeGreaterThan(75);
    expect(whiteBarPercent({ type: "cp", value: -300 })).toBeLessThan(25);
    expect(whiteBarPercent({ type: "cp", value: 2000 })).toBeLessThanOrEqual(100);
    expect(whiteBarPercent({ type: "mate", value: 4 })).toBe(100);
    expect(whiteBarPercent({ type: "mate", value: -1 })).toBe(0);
  });

  it("is symmetric: +x for White mirrors −x for Black", () => {
    expect(whiteBarPercent({ type: "cp", value: 150 }) + whiteBarPercent({ type: "cp", value: -150 })).toBeCloseTo(100);
  });

  it("formats scores the way chess sites do", () => {
    expect(formatScore({ type: "cp", value: 22 })).toBe("+0.22");
    expect(formatScore({ type: "cp", value: -150 })).toBe("−1.50");
    expect(formatScore({ type: "cp", value: 0 })).toBe("0.00");
    expect(formatScore({ type: "mate", value: 3 })).toBe("M3");
    expect(formatScore({ type: "mate", value: -2 })).toBe("−M2");
  });
});
