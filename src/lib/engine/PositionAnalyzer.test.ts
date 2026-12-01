// Tests for PositionAnalyzer's to-do-list logic, using a FAKE engine
// (a real Stockfish needs a browser Web Worker).
import { describe, expect, it } from "vitest";
import { ANALYSIS_GO, PositionAnalyzer, REVIEW_GO, type Evaluation } from "./PositionAnalyzer";
import type { SearchRequest } from "./StockfishEngine";

/** A pretend engine: reports one live line, then "finishes" with a best move. */
function fakeEngine() {
  const searched: string[] = [];
  const goes: string[] = [];
  return {
    searched,
    goes,
    async search(req: SearchRequest) {
      searched.push(req.fen);
      goes.push(req.go);
      const line = { depth: 16, multipv: 1, score: { type: "cp" as const, value: req.fen.length }, pv: [`move-${req.fen}`] };
      req.onInfo?.(line);
      await Promise.resolve(); // let other code run, like a real engine would
      return { bestMove: `move-${req.fen}`, lines: [line] };
    },
  };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

describe("PositionAnalyzer", () => {
  it("analyses each wanted position in order and marks results final", async () => {
    const engine = fakeEngine();
    let latest: ReadonlyMap<string, Evaluation> = new Map();
    const analyzer = new PositionAnalyzer(engine, (r) => (latest = r));
    analyzer.want(["C", "B", "A"]); // newest first
    await settle();
    expect(engine.searched).toEqual(["C", "B", "A"]);
    expect(latest.get("B")).toEqual({ score: { type: "cp", value: 1 }, bestMove: "move-B", pv: ["move-B"], lines: [{ score: { type: "cp", value: 1 }, pv: ["move-B"] }], depth: 16, final: true });
  });

  it("never analyses the same position twice", async () => {
    const engine = fakeEngine();
    const analyzer = new PositionAnalyzer(engine, () => {});
    analyzer.want(["B", "A"]);
    await settle();
    analyzer.want(["C", "B", "A"]); // a new move was played
    await settle();
    expect(engine.searched).toEqual(["B", "A", "C"]);
  });

  it("evaluate() jumps the queue and resolves with the finished result", async () => {
    const engine = fakeEngine();
    const analyzer = new PositionAnalyzer(engine, () => {});
    analyzer.want(["C", "B", "A"]);
    const result = analyzer.evaluate("WHATIF");
    await settle();
    expect(engine.searched.slice(0, 2)).toEqual(["C", "WHATIF"]); // C was already running
    expect((await result).bestMove).toBe("move-WHATIF");
    // Asking again is instant: no second search.
    await analyzer.evaluate("WHATIF");
    expect(engine.searched.filter((f) => f === "WHATIF")).toHaveLength(1);
  });

  it("follows a list that changes mid-work (e.g. after Undo) and stops after dispose", async () => {
    const engine = fakeEngine();
    const analyzer = new PositionAnalyzer(engine, () => {});
    analyzer.want(["C", "B", "A"]);
    analyzer.want(["X"]); // replaced before the first search finished
    await settle();
    expect(engine.searched).toEqual(["C", "X"]); // C was already running; B and A are no longer wanted
    analyzer.dispose();
    analyzer.want(["Y"]);
    await settle();
    expect(engine.searched).toEqual(["C", "X"]);
  });

  it("searches with the given time limit (quicker REVIEW_GO for reviews)", async () => {
    const play = fakeEngine();
    new PositionAnalyzer(play, () => {}).want(["A"]);
    const review = fakeEngine();
    new PositionAnalyzer(review, () => {}, REVIEW_GO).want(["A"]);
    await settle();
    expect(play.goes).toEqual([ANALYSIS_GO]);
    expect(review.goes).toEqual([REVIEW_GO]);
  });
});
