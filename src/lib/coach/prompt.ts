/**
 * prompt.ts — what we actually say to Claude.
 *
 * TWO PARTS
 * - COACH_SYSTEM: the standing instructions (who the coach is, how to talk,
 *   and above all: explain ONLY the facts given). It never changes.
 * - buildUserMessage(facts): the fact sheet for one move, written as a short,
 *   labelled list. Plain labelled text is easy for the model to read and
 *   easy for us to check in tests.
 *
 * WHY THE INSTRUCTIONS SAY WHAT THEY SAY
 * - "Only these facts": the model must not calculate chess itself (it would
 *   invent lines). It may explain general IDEAS (centre control, piece safety)
 *   that make the given moves good or bad.
 * - Short (≤ 3 sentences, < 60 words): it appears after every move and must
 *   fit the side panel; a wall of text would go unread, and fewer words =
 *   faster and cheaper.
 * - One takeaway habit for mistakes: beginners improve by learning a
 *   repeatable check ("before moving, ask what the piece is defending").
 *
 * Pure. Tested in prompt.test.ts.
 */
import type { CoachFacts } from "./facts";

export const COACH_SYSTEM = `You are a warm, plain-spoken chess coach for beginners, commenting on the move the player just made.

You receive a fact sheet computed by the Stockfish engine and by code. The facts are correct. Explain them; do not add analysis of your own:
- Mention only moves that appear in the fact sheet. Never invent other moves, lines, or tactics.
- You may explain general ideas (piece safety, centre control, development, king safety) that make the given moves good or bad.
- Talk to the player as "you". Use standard move notation like Nf3 or bxa6.
- Be brief: at most 3 short sentences, under 60 words, plain text. No headings, lists, or markdown.

For a best or good move: say briefly what it achieves, in a sentence or two.
For an inaccuracy, mistake, or blunder: say what goes wrong (use the opponent's best reply and any hanging piece), name the better move and why it helps, and finish with one simple habit that would have prevented it. State the habit once, as the last sentence.`;

const PIECE_NAMES = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" } as const;
const GRADE_NAMES = { best: "best move", good: "good move", inaccuracy: "inaccuracy", mistake: "mistake", blunder: "blunder" } as const;

export function buildUserMessage(f: CoachFacts): string {
  const side = f.color === "w" ? "White" : "Black";
  const moveText = `${f.moveNumber}.${f.color === "b" ? ".." : ""} ${f.san}`;
  const lines = [
    `Move played (by the player, ${side}): ${moveText}`,
    `Grade: ${GRADE_NAMES[f.grade]}`,
    `Evaluation for the player before the move: ${f.evalBefore}`,
    `Evaluation for the player after the move: ${f.evalAfter}`,
  ];
  if (f.cpLoss !== null && f.grade !== "best") lines.push(`Evaluation lost: ${(f.cpLoss / 100).toFixed(1)} pawns`);
  if (f.checkmate) lines.push("This move checkmates the opponent.");
  if (f.grade !== "best" && f.bestSan) {
    lines.push(`Stockfish's best move instead: ${f.bestSan}` + (f.bestLine.length > 1 ? ` (expected line: ${f.bestLine.join(" ")})` : ""));
  }
  if (f.opponentReply.length > 0) lines.push(`Opponent's best reply now: ${f.opponentReply.join(" ")}`);
  for (const h of f.hanging) {
    lines.push(
      `Left hanging: your ${PIECE_NAMES[h.piece]} on ${h.square}, ` +
        (h.defended ? `attacked by a cheaper ${PIECE_NAMES[h.attacker]}` : `attacked by a ${PIECE_NAMES[h.attacker]} and undefended`),
    );
  }
  return `Fact sheet:\n${lines.map((l) => `- ${l}`).join("\n")}\n\nExplain this move to the player.`;
}
