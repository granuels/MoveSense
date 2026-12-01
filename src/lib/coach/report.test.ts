// Tests for the post-game report's fact sheet and message.
import { describe, expect, it } from "vitest";
import type { SideSummary, TurningPoint } from "@/lib/chess/gameSummary";
import { readInfo } from "@/lib/import/pgn";
import { buildReportFacts, buildReportMessage, REPORT_SYSTEM, ReportFactsSchema, reviewSummaryText } from "./report";

const side = (accuracy: number, blunder: number): SideSummary => ({
  accuracy,
  counts: { best: 10, good: 5, inaccuracy: 2, mistake: 1, blunder },
  moves: 18 + blunder,
});
const info = readInfo({
  White: "Hikaru",
  Black: "petrgnojek",
  WhiteElo: "3440",
  BlackElo: "2730",
  Result: "1-0",
  Termination: "Hikaru won by resignation",
  Opening: "Modern Defense",
});
const blunder: TurningPoint = { index: 30, moveNumber: 16, color: "b", san: "Nc5", label: "blunder", winLoss: 40, bestSan: "Nf6", moverBefore: 55, moverAfter: 15 };

const facts = buildReportFacts({
  you: "b",
  info,
  plies: 75,
  white: side(91.2, 0),
  black: side(72.5, 2),
  turningPoints: [blunder],
  habits: [{ title: "Leaving pieces unprotected", times: 2 }],
});

describe("buildReportFacts", () => {
  it("puts YOUR side first and marks whose turning points they are", () => {
    expect(facts.yourPlay.accuracy).toBe(72.5);
    expect(facts.opponentPlay.accuracy).toBe(91.2);
    expect(facts.moves).toBe(38);
    expect(facts.turningPoints[0]).toMatchObject({ moveNumber: 16, byYou: true, grade: "blunder", bestSan: "Nf6" });
  });

  it("passes its own schema (what /api/report checks)", () => {
    expect(ReportFactsSchema.safeParse(facts).success).toBe(true);
  });

  it("trims over-long names instead of failing the schema", () => {
    const long = buildReportFacts({ you: "w", info: { ...info, white: "x".repeat(200) }, plies: 2, white: side(90, 0), black: side(90, 0), turningPoints: [], habits: [] });
    expect(ReportFactsSchema.safeParse(long).success).toBe(true);
  });
});

describe("buildReportMessage", () => {
  const text = buildReportMessage(facts);
  it("states who the player is, the result and every turning point", () => {
    expect(text).toContain("The player is petrgnojek, playing Black.");
    expect(text).toContain("White won (Hikaru won by resignation) after 38 moves");
    expect(text).toContain("move 16, the player played Nc5 (a blunder); better was Nf6; the player's winning chances went from 55 to 15");
    expect(text).toContain("accuracy score 73 out of 100");
    expect(text).toContain("Leaving pieces unprotected (2×)");
  });

  it("says so when nobody made a big mistake", () => {
    expect(buildReportMessage({ ...facts, turningPoints: [] })).toContain("Turning points: none");
  });
});

describe("REPORT_SYSTEM", () => {
  it("asks for three short plain paragraphs without jargon", () => {
    expect(REPORT_SYSTEM).toMatch(/three short paragraphs/);
    expect(REPORT_SYSTEM).toMatch(/Never say "engine", "Stockfish"/);
  });
});

describe("reviewSummaryText", () => {
  it("lists turning points from the player's side, for the chat", () => {
    expect(reviewSummaryText([blunder], "b")).toBe(
      "Turning points of the game: move 16, the player played Nc5 (a blunder, better was Nf6; the player's winning chances 55 → 15)",
    );
    expect(reviewSummaryText([blunder], "w")).toContain("the opponent played Nc5");
    expect(reviewSummaryText([], "w")).toContain("none");
  });
});
