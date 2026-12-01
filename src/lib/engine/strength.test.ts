/**
 * Tests for strength.ts: which mode each rating uses, and how moves are picked.
 * `random` is replaced with fixed numbers so the "random" choice is predictable.
 */
import { describe, expect, it } from "vitest";
import { botSettingsFor, pickMove, type Candidate } from "./strength";

describe("botSettingsFor", () => {
  it("uses Stockfish's own limiter from 1320 up", () => {
    expect(botSettingsFor(1320)).toMatchObject({ mode: "limit", elo: 1320 });
    expect(botSettingsFor(2400)).toMatchObject({ mode: "limit", elo: 2400 });
  });

  it("uses our candidate-picking below 1320, looser the lower the rating", () => {
    const at1200 = botSettingsFor(1200);
    const at600 = botSettingsFor(600);
    expect(at1200.mode).toBe("choose");
    expect(at600.mode).toBe("choose");
    if (at1200.mode === "choose" && at600.mode === "choose") {
      expect(at600.temperatureCp).toBeGreaterThan(at1200.temperatureCp);
    }
  });

  it("clamps out-of-range ratings", () => {
    expect(botSettingsFor(5000)).toMatchObject({ mode: "limit", elo: 2400 });
    expect(botSettingsFor(100)).toEqual(botSettingsFor(600));
  });
});

describe("pickMove", () => {
  const candidates: Candidate[] = [
    { move: "best", score: { type: "cp", value: 50 } },
    { move: "ok", score: { type: "cp", value: 0 } },
    { move: "blunder", score: { type: "cp", value: -400 } },
  ];

  it("random = 0 always picks the first (best) candidate", () => {
    expect(pickMove(candidates, 100, () => 0)).toBe("best");
  });

  it("a low temperature (strong bot) almost always picks the best move", () => {
    // Even at random = 0.99, the best move's weight dominates.
    expect(pickMove(candidates, 5, () => 0.99)).toBe("best");
  });

  it("a high temperature (weak bot) sometimes picks worse moves", () => {
    const picks = new Set([0.1, 0.5, 0.8, 0.99].map((r) => pickMove(candidates, 400, () => r)));
    expect(picks.size).toBeGreaterThan(1);
  });

  it("treats a forced mate as far better than any material score", () => {
    const withMate: Candidate[] = [
      { move: "mate", score: { type: "mate", value: 2 } },
      { move: "pawn", score: { type: "cp", value: 900 } },
    ];
    expect(pickMove(withMate, 400, () => 0.9)).toBe("mate");
  });

  it("throws on an empty list instead of returning nonsense", () => {
    expect(() => pickMove([], 100)).toThrow();
  });
});
