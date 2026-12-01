/**
 * report.ts — the post-game report: the fact sheet (checked with Zod), the
 * instructions for Claude, and the message built from the facts.
 *
 * SAME RULE AS THE COACH NOTE: code and Stockfish compute the facts
 * (result, accuracy, grade counts, turning points, habits); Claude only
 * turns them into a short, friendly write-up. It never judges moves itself.
 *
 * WHAT THE FACT SHEET HOLDS
 *   you / players / result / how it ended / opening
 *   accuracy and grade counts for both sides (gameSummary.ts)
 *   up to 4 turning points: move, grade, better move, winning chances
 *     before → after (from the mover's side)
 *   the habits this game showed (habits.ts)
 *
 * Pure. Tested in report.test.ts.
 */
import { z } from "zod";
import type { GameInfo } from "@/lib/import/pgn";
import type { SideSummary, TurningPoint } from "@/lib/chess/gameSummary";
import { cleanLabel, SAFETY_RULES, SafeHabitTitle, SafeLabel, SafeSan } from "./safeText";

// Strict formats (safeText.ts). Names, openings and endings come from PGN
// files anyone can write, so they're the main prompt-injection risk.
const name = SafeLabel(60);
const san = SafeSan;
const counts = z.object({
  best: z.number().int().min(0).max(500),
  good: z.number().int().min(0).max(500),
  inaccuracy: z.number().int().min(0).max(500),
  mistake: z.number().int().min(0).max(500),
  blunder: z.number().int().min(0).max(500),
});
const side = z.object({ accuracy: z.number().min(0).max(100).nullable(), counts });

export const ReportFactsSchema = z.object({
  you: z.enum(["w", "b"]),
  white: z.object({ name, rating: z.number().int().min(0).max(4000).nullable() }),
  black: z.object({ name, rating: z.number().int().min(0).max(4000).nullable() }),
  result: z.enum(["1-0", "0-1", "1/2-1/2", "*"]),
  termination: SafeLabel(80).nullable(),
  opening: SafeLabel(120).nullable(),
  moves: z.number().int().min(1).max(500), // full moves
  yourPlay: side,
  opponentPlay: side,
  turningPoints: z
    .array(
      z.object({
        moveNumber: z.number().int().min(1).max(500),
        byYou: z.boolean(),
        san,
        grade: z.enum(["mistake", "blunder"]),
        bestSan: san.nullable(),
        moverBefore: z.number().min(0).max(100),
        moverAfter: z.number().min(0).max(100),
      }),
    )
    .max(4),
  habits: z.array(z.object({ title: SafeHabitTitle, times: z.number().int().min(1).max(500) })).max(4),
});
export type ReportFacts = z.infer<typeof ReportFactsSchema>;

export const REPORT_SYSTEM = `You are a friendly chess teacher writing a short report about a game a beginner just played. Speak simply, the way you would to a curious 12-year-old.

The facts come from a chess computer and are correct. Use only them:
- Mention only moves and numbers that appear in the facts. Never invent moves, tactics or evaluations.
- Use everyday words. Never say "engine", "Stockfish", "evaluation", "line", "variation", "fact sheet", "accuracy formula" or "centipawn". Explain any chess word you use.
- "Winning chances" go from 0 (lost) to 100 (won); 50 is equal.
- The "accuracy score" (0–100) says how close the moves were to the best ones overall. It is NOT the share of best moves; the counts of best, good, etc. moves are given separately.

Write exactly three short paragraphs, separated by a blank line, plain text with no headings, lists or markdown:
1. How the game went, in one or two sentences (who won and how, and how well the player played).
2. The moment that mattered most and what would have been better (use the turning points; if the opponent made the big mistake, say whether the player made the most of it).
3. One thing to practise next time, starting with "Next time:".
Keep the whole report under 110 words. Talk to the player as "you".

${SAFETY_RULES}`;

/** Build the fact sheet from the review page's numbers. */
export function buildReportFacts(input: {
  you: "w" | "b";
  info: GameInfo;
  plies: number;
  white: SideSummary;
  black: SideSummary;
  turningPoints: TurningPoint[];
  habits: { title: string; times: number }[];
}): ReportFacts {
  const { you, info } = input;
  const pick = (s: SideSummary) => ({ accuracy: s.accuracy, counts: s.counts });
  // Clean again here (the server rejects anything that isn't clean).
  const label = (s: string | null, n: number) => (s ? cleanLabel(s, n) || null : null);
  return {
    you,
    white: { name: label(info.white, 60) ?? "White", rating: info.whiteElo },
    black: { name: label(info.black, 60) ?? "Black", rating: info.blackElo },
    result: info.result,
    termination: label(info.termination, 80),
    opening: label(info.opening, 120),
    moves: Math.max(1, Math.ceil(input.plies / 2)),
    yourPlay: pick(you === "w" ? input.white : input.black),
    opponentPlay: pick(you === "w" ? input.black : input.white),
    turningPoints: input.turningPoints.map((t) => ({
      moveNumber: t.moveNumber,
      byYou: t.color === you,
      san: t.san,
      grade: t.label === "blunder" ? "blunder" : "mistake",
      bestSan: t.bestSan,
      moverBefore: t.moverBefore,
      moverAfter: t.moverAfter,
    })),
    habits: input.habits.slice(0, 4),
  };
}

const RESULT_TEXT = { "1-0": "White won", "0-1": "Black won", "1/2-1/2": "It was a draw", "*": "The game was not finished" } as const;

/** The fact sheet as plain lines for Claude. */
export function buildReportMessage(f: ReportFacts): string {
  const youName = f.you === "w" ? f.white.name : f.black.name;
  const player = (p: { name: string; rating: number | null }) => (p.rating ? `${p.name} (${p.rating})` : p.name);
  const play = (s: ReportFacts["yourPlay"]) =>
    `${s.accuracy === null ? "accuracy unknown" : `accuracy score ${Math.round(s.accuracy)} out of 100`}; ` +
    `${s.counts.best} best, ${s.counts.good} good, ${s.counts.inaccuracy} inaccuracies, ${s.counts.mistake} mistakes, ${s.counts.blunder} blunders`;

  const lines = [
    `The player is ${youName}, playing ${f.you === "w" ? "White" : "Black"}.`,
    `White: ${player(f.white)}. Black: ${player(f.black)}.`,
    `Result: ${RESULT_TEXT[f.result]}${f.termination ? ` (${f.termination})` : ""} after ${f.moves} moves.`,
  ];
  if (f.opening) lines.push(`Opening: ${f.opening}.`);
  lines.push(`The player's moves: ${play(f.yourPlay)}.`, `The opponent's moves: ${play(f.opponentPlay)}.`);
  if (f.turningPoints.length === 0) lines.push("Turning points: none; nobody made a big mistake.");
  for (const t of f.turningPoints) {
    const who = t.byYou ? "the player" : "the opponent";
    let text = `Turning point: move ${t.moveNumber}, ${who} played ${t.san} (a ${t.grade})`;
    if (t.bestSan) text += `; better was ${t.bestSan}`;
    text += `; ${who}'s winning chances went from ${Math.round(t.moverBefore)} to ${Math.round(t.moverAfter)}`;
    lines.push(text + ".");
  }
  if (f.habits.length > 0) lines.push(`Habits seen in this game: ${f.habits.map((h) => `${h.title} (${h.times}×)`).join("; ")}.`);
  return `<fact_sheet>\n${lines.map((l) => `- ${l}`).join("\n")}\n</fact_sheet>\n\nWrite the report.`;
}

/**
 * The game's turning points as one line for the review page's chat, so
 * "what was my biggest mistake?" can be answered from facts.
 */
export function reviewSummaryText(points: TurningPoint[], you: "w" | "b"): string {
  if (points.length === 0) return "Turning points of the game: none, nobody made a big mistake.";
  const parts = points.map((t) => {
    const who = t.color === you ? "the player" : "the opponent";
    const better = t.bestSan ? `, better was ${t.bestSan}` : "";
    return `move ${t.moveNumber}, ${who} played ${t.san} (a ${t.label}${better}; ${who}'s winning chances ${t.moverBefore} → ${t.moverAfter})`;
  });
  return `Turning points of the game: ${parts.join("; ")}`.slice(0, 900);
}
