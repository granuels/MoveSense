/**
 * chat.ts — the "Ask the coach" conversation: what the browser sends and
 * how it becomes a prompt for Claude.
 *
 * SESSION MEMORY
 * Claude remembers nothing between requests: every request must contain the
 * conversation so far. So the browser keeps the chat (useChat) and sends the
 * recent messages each time (`history`, at most the last 12). That's what
 * lets you ask "and why is that?" and have the coach know what "that" is.
 * It's per game: a new game starts a new conversation.
 *
 * GROUNDING (same rule as the coach note)
 * Each question travels with a fresh fact sheet (`context`), all computed by
 * code and Stockfish:
 *   - the game so far (moves in normal notation),
 *   - your last move's facts (the same sheet the coach note uses),
 *   - your best options right now (Stockfish's top 3), if it's your turn,
 *   - "what if" checks of any move named in the question (whatif.ts),
 *   - your repeated habits.
 * Claude must answer from these facts only.
 *
 * Pure. Tested in chat.test.ts.
 */
import { z } from "zod";
import { CoachFactsSchema } from "./facts";
import { neutraliseTags, SAFETY_RULES, SafeHabitTitle, SafeLabel, SafeMoveList, SafeSan, SafeScore, SafeSummary } from "./safeText";
import { WhatIfFactSchema, type WhatIfFact } from "./whatif";

const san = SafeSan; // strict formats: see safeText.ts

export const ChatRequestSchema = z.object({
  question: z.string().trim().min(1).max(400),
  history: z.array(z.object({ role: z.enum(["user", "coach"]), text: z.string().max(1500) })).max(12),
  context: z.object({
    you: z.enum(["w", "b"]),
    moves: SafeMoveList, // "1. e4 e5 2. Nf3 …"
    lastMove: CoachFactsSchema.nullable(),
    options: z.array(z.object({ san, score: SafeScore, line: z.array(san).max(8) })).max(3),
    whatIfs: z.array(WhatIfFactSchema).max(2),
    habits: z.array(z.object({ title: SafeHabitTitle, times: z.number().int().min(1).max(10000) })).max(4),
    gameOver: SafeLabel(80).nullable(),
    // Review page only: the game's turning points, written by code (reviewSummaryText).
    review: SafeSummary(900).nullable().optional(),
  }),
});
export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export const CHAT_SYSTEM = `You are a friendly chess teacher chatting with a complete beginner about their game. Speak simply, the way you would to a curious 12-year-old.

Each question comes with a fact sheet worked out by a chess computer. The facts are correct. Answer from them only:
- Mention only moves that appear in the fact sheet. Never invent moves, tactics or evaluations.
- If the player asks about a move that isn't in the fact sheet, say you can check any move if they type it like Nf3 or e4.
- "What if" entries are moves the player asked about, already checked by the computer: explain what happens after them.
- Use everyday words. Never say "engine", "Stockfish", "evaluation", "line", "variation", "fact sheet" or "centipawn". Explain any chess word you use.
- Scores like +1.5 mean the player is about one and a half pawns better; you may say "a bit better" or "a piece up" instead of numbers.
- Be brief: at most 4 short sentences, plain text, no headings, lists or markdown.

${SAFETY_RULES}`;

const GRADE = { best: "the best move", good: "a good move", inaccuracy: "an inaccuracy", mistake: "a mistake", blunder: "a blunder" } as const;
const PIECE = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" } as const;

function whatIfLine(w: WhatIfFact): string {
  const when = w.when === "instead" ? "instead of the player's last move" : "in the current position";
  const parts = [`${w.san} ${when}: ${GRADE[w.grade]}`];
  if (w.checkmate) parts.push("it is checkmate");
  else parts.push(`score for the player afterwards ${w.evalForPlayer}`);
  if (w.grade !== "best" && w.bestSan) parts.push(`the best move there was ${w.bestSan}`);
  if (w.opponentReply.length > 0) parts.push(`opponent's best reply: ${w.opponentReply.join(" ")}`);
  for (const h of w.hanging) parts.push(`it leaves the ${PIECE[h.piece]} on ${h.square} unprotected`);
  return parts.join("; ");
}

/** The fact sheet that goes with the question. */
export function buildChatContext(c: ChatRequest["context"]): string {
  const lines = [`The player plays ${c.you === "w" ? "White" : "Black"}.`, `Moves so far: ${c.moves || "none yet"}`];
  if (c.gameOver) lines.push(`The game is over: ${c.gameOver}`);
  if (c.lastMove) {
    const m = c.lastMove;
    let text = `Player's last move: ${m.san} (${GRADE[m.grade]})`;
    if (m.grade !== "best" && m.bestSan) text += `, better was ${m.bestSan}`;
    if (m.cpLoss !== null && m.grade !== "best") text += `, it cost about ${(m.cpLoss / 100).toFixed(1)} pawns`;
    if (m.opponentReply.length > 0 && m.grade !== "best" && m.grade !== "good") text += `; opponent's best reply: ${m.opponentReply.join(" ")}`;
    for (const h of m.hanging) text += `; it left the ${PIECE[h.piece]} on ${h.square} unprotected`;
    lines.push(text);
  }
  if (c.options.length > 0) {
    lines.push(`Player's best moves right now: ${c.options.map((o) => `${o.san} (${o.score}, then ${o.line.slice(1).join(" ") || "…"})`).join("; ")}`);
  }
  for (const w of c.whatIfs) lines.push(`What if ${whatIfLine(w)}`);
  if (c.review) lines.push(c.review);
  if (c.habits.length > 0) lines.push(`Habits seen in the player's games: ${c.habits.map((h) => `${h.title} (${h.times}×)`).join("; ")}`);
  return `<fact_sheet>\n${lines.map((l) => `- ${l}`).join("\n")}\n</fact_sheet>`;
}

/** ["e4","e5","Nf3"] → "1. e4 e5 2. Nf3" (only the last `maxPlies`, to keep requests small). */
export function formatMoveList(history: string[], maxPlies = 60): string {
  const start = Math.max(0, history.length - maxPlies);
  const parts: string[] = [];
  for (let i = start; i < history.length; i++) {
    const n = Math.floor(i / 2) + 1;
    if (i % 2 === 0) parts.push(`${n}. ${history[i]}`);
    else parts.push(i === start ? `${n}... ${history[i]}` : history[i]);
  }
  return parts.join(" ");
}

/** The messages for Claude: earlier turns, then the fact sheet + the new question. */
export function buildChatMessages(req: ChatRequest): { role: "user" | "assistant"; content: string }[] {
  // The player's own words can't fake our tags (neutraliseTags swaps < and >).
  const earlier = req.history.map((m) => ({ role: m.role === "user" ? ("user" as const) : ("assistant" as const), content: neutraliseTags(m.text) }));
  // The API needs the conversation to start with the user: drop a leading coach turn.
  while (earlier.length > 0 && earlier[0].role === "assistant") earlier.shift();
  return [...earlier, { role: "user", content: `${buildChatContext(req.context)}\n\n<player_question>\n${neutraliseTags(req.question)}\n</player_question>` }];
}
