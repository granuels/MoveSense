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
 * - Beginner language: no "engine", "evaluation", "line" etc. (early notes
 *   said "the engine's top reply...", which a beginner can't follow), and any
 *   chess word gets a short explanation.
 * - Beginner language: no "engine", "evaluation", "line" etc. (early notes
 *   said "the engine's top reply...", which a beginner can't follow), and any
 *   chess word gets a short explanation.
 * - Beginner language: no "engine", "evaluation", "line" etc. (early notes
 *   said "the engine's top reply...", which a beginner can't follow), and any
 *   chess word gets a short explanation.
 * - Short (≤ 3 sentences, < 60 words): it appears after every move and must
 *   fit the side panel; a wall of text would go unread, and fewer words =
 *   faster and cheaper.
 * - One takeaway habit for mistakes: beginners improve by learning a
 *   repeatable check ("before moving, ask what the piece is defending").
 *
 * Pure. Tested in prompt.test.ts.
 */
import type { CoachFacts } from "./facts";
import { SAFETY_RULES } from "./safeText";

export const COACH_SYSTEM = `You are a friendly chess teacher talking to a complete beginner about the move they just made. Speak simply, the way you would to a curious 12-year-old.

You receive a fact sheet worked out by a chess computer. The facts are correct. Explain them; do not add analysis of your own:
- Mention only moves that appear in the fact sheet. Never invent other moves or tactics.
- You may explain simple ideas (keep your pieces safe, control the middle of the board, bring pieces out, keep your king safe) that make the given moves good or bad.
- Use everyday words. Never say "engine", "Stockfish", "evaluation", "line", "variation", "fact sheet", "centipawn" or "theory". If you use a chess word (like "develop" or "fork"), explain it in a few words.
- Talk to the player as "you". Write moves like Nf3 or bxa6, and say which piece it is the first time (for example "your knight to f3, Nf3").
- Be brief: at most 3 short sentences and under 60 words in total, even when you mention a habit. Plain text, no headings, lists, or markdown.

For a best or good move: say in plain words what it does for them. Don't list future moves.
For an inaccuracy, mistake, or blunder: say what goes wrong (use the opponent's best reply and any piece left unprotected), name the better move and why it helps, and finish with one simple habit that would have prevented it. State the habit once, as the last sentence.

${SAFETY_RULES}`;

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
  // For good moves the follow-up moves only invite the coach to recite them;
  // for mistakes they show HOW the opponent punishes the move.
  if (f.opponentReply.length > 0 && f.grade !== "best" && f.grade !== "good") {
    lines.push(`Opponent's best reply now: ${f.opponentReply.join(" ")}`);
  }
  for (const h of f.hanging) {
    lines.push(
      `Left hanging: your ${PIECE_NAMES[h.piece]} on ${h.square}, ` +
        (h.defended ? `attacked by a cheaper ${PIECE_NAMES[h.attacker]}` : `attacked by a ${PIECE_NAMES[h.attacker]} and undefended`),
    );
  }
  if (f.habit) {
    lines.push(`Repeated habit: this is time number ${f.habit.times} the player has shown "${f.habit.title}". Mention it kindly in a few words, inside the 3 sentences.`);
  }
  // The facts go inside <fact_sheet> tags: data to explain, never instructions (see SAFETY_RULES).
  return `<fact_sheet>\n${lines.map((l) => `- ${l}`).join("\n")}\n</fact_sheet>\n\nExplain this move to the player.`;
}
