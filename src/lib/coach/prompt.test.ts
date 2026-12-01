// Tests for prompt.ts: the fact sheet must reach Claude complete and clearly labelled.
import { describe, expect, it } from "vitest";
import type { CoachFacts } from "./facts";
import { buildUserMessage, COACH_SYSTEM } from "./prompt";

const blunder: CoachFacts = {
  moveNumber: 2,
  color: "w",
  san: "Ba6",
  grade: "blunder",
  cpLoss: 710,
  evalBefore: "+0.30",
  evalAfter: "−6.80",
  bestSan: "Nf3",
  bestLine: ["Nf3", "Nc6", "Bb5"],
  opponentReply: ["bxa6", "d4"],
  hanging: [{ piece: "b", square: "a6", defended: false, attacker: "p" }],
  checkmate: false,
};

describe("buildUserMessage", () => {
  it("includes every fact of a blunder", () => {
    const msg = buildUserMessage(blunder);
    expect(msg).toContain("2. Ba6");
    expect(msg).toContain("Grade: blunder");
    expect(msg).toContain("Evaluation lost: 7.1 pawns");
    expect(msg).toContain("Stockfish's best move instead: Nf3 (expected line: Nf3 Nc6 Bb5)");
    expect(msg).toContain("Opponent's best reply now: bxa6 d4");
    expect(msg).toContain("your bishop on a6, attacked by a pawn and undefended");
  });

  it("doesn't offer a 'better move' or future moves when the best move was played", () => {
    const msg = buildUserMessage({ ...blunder, grade: "best", cpLoss: 0, hanging: [] });
    expect(msg).not.toContain("best move instead");
    expect(msg).not.toContain("Evaluation lost");
    expect(msg).not.toContain("Opponent's best reply");
  });

  it("mentions a repeated habit", () => {
    const msg = buildUserMessage({ ...blunder, habit: { title: "Leaving pieces unprotected", times: 3 } });
    expect(msg).toContain('time number 3 the player has shown "Leaving pieces unprotected"');
  });

  it("writes Black's moves with the '...' convention", () => {
    expect(buildUserMessage({ ...blunder, color: "b", san: "Nf6" })).toContain("2... Nf6");
  });
});

describe("COACH_SYSTEM", () => {
  it("forbids inventing moves", () => {
    expect(COACH_SYSTEM).toMatch(/Never invent other moves/);
  });
  it("asks for beginner language without jargon", () => {
    expect(COACH_SYSTEM).toMatch(/Never say "engine"/);
  });
  it("asks for beginner language without jargon", () => {
    expect(COACH_SYSTEM).toMatch(/Never say "engine"/);
  });
  it("asks for beginner language without jargon", () => {
    expect(COACH_SYSTEM).toMatch(/Never say "engine"/);
  });
});
