/**
 * facts.ts — the exact FACTS the AI coach is allowed to talk about.
 *
 * THE CORE RULE OF THIS PROJECT
 * Stockfish and our code compute chess truth; the language model only
 * explains it. Language models are bad at calculating chess and will
 * confidently invent wrong moves. So the coach never sees "figure this
 * position out". It gets a short, verified fact sheet:
 *   - the move, its grade, and what it cost,
 *   - the evaluation before and after (from the mover's point of view),
 *   - Stockfish's better move AND the line that follows it,
 *   - the opponent's best reply to the move played (that's usually WHY a
 *     mistake is a mistake: "after Ba6, bxa6 just wins the bishop"),
 *   - pieces the move left hanging, and whether it was checkmate,
 *   - a repeated habit (habits.ts), if this move shows one you've shown
 *     before, so the coach can say "that's the 3rd time…".
 * Every move is written in normal notation (SAN), because that's what the
 * coach should say back to the player.
 *
 * THE SCHEMA (Zod)
 * The fact sheet travels from the browser to our server. A server must never
 * trust what a browser sends (anyone can send anything to /api/coach), so
 * the route checks it against CoachFactsSchema first. Zod lets us write the
 * shape once and get both the runtime check and the TypeScript type.
 *
 * Pure. Tested in facts.test.ts.
 */
import { Chess } from "chess.js";
import { z } from "zod";
import type { Evaluation } from "@/lib/engine/PositionAnalyzer";
import { formatScore, uciToMove, type Score } from "@/lib/engine/uci";
import type { MoveReview, PlayedMove } from "@/lib/chess/review";
import { SafeHabitTitle, SafeSan, SafeScore, SafeSquare } from "./safeText";

const PIECES = ["p", "n", "b", "r", "q", "k"] as const;
// Every text field has a strict format (safeText.ts): no room for injected instructions.
const san = SafeSan;

export const CoachFactsSchema = z.object({
  moveNumber: z.number().int().min(1).max(1000),
  color: z.enum(["w", "b"]),
  san,
  grade: z.enum(["best", "good", "inaccuracy", "mistake", "blunder"]),
  cpLoss: z.number().min(0).max(100000).nullable(),
  evalBefore: SafeScore, // mover's view, e.g. "+0.30", "M3"
  evalAfter: SafeScore, // or "mate delivered" (14 characters: a limit of 12 once rejected every checkmate)
  bestSan: san.nullable(),
  bestLine: z.array(san).max(8), // Stockfish's line starting with the best move
  opponentReply: z.array(san).max(8), // the opponent's best continuation after the move played
  hanging: z
    .array(z.object({ piece: z.enum(PIECES), square: SafeSquare, defended: z.boolean(), attacker: z.enum(PIECES) }))
    .max(16),
  checkmate: z.boolean(),
  habit: z.object({ title: SafeHabitTitle, times: z.number().int().min(2).max(10000) }).nullable().optional(),
});

export type CoachFacts = z.infer<typeof CoachFactsSchema>;

/** Play a UCI line from `fen` and return it in SAN, stopping at the first move that doesn't fit. */
export function lineToSan(fen: string, uciMoves: string[]): string[] {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const uci of uciMoves) {
    try {
      out.push(chess.move(uciToMove(uci)).san);
    } catch {
      break;
    }
  }
  return out;
}

/** A side-to-move score shown from the OTHER side's view ("+1.00" ↔ "−1.00"). */
const flip = (score: Score): Score => ({ ...score, value: -score.value });

export function buildCoachFacts(
  move: PlayedMove,
  moveIndex: number, // 0 = White's first move
  review: MoveReview,
  before: Evaluation, // position before the move (mover to move)
  after: Evaluation, // position after the move (opponent to move)
  habit: { title: string; times: number } | null = null, // only when shown at least twice
): CoachFacts {
  const checkmate = new Chess(move.after).isCheckmate();
  return {
    moveNumber: Math.floor(moveIndex / 2) + 1,
    color: move.color,
    san: move.san,
    grade: review.label,
    cpLoss: review.cpLoss,
    // formatScore writes "+" for "good for the side the score belongs to";
    // both scores are turned into the MOVER's view first.
    evalBefore: formatScore(before.score),
    evalAfter: checkmate ? "mate delivered" : formatScore(flip(after.score)),
    bestSan: review.bestSan,
    bestLine: lineToSan(move.before, before.pv),
    opponentReply: checkmate ? [] : lineToSan(move.after, after.pv),
    hanging: review.hanging.map((h) => ({ piece: h.piece, square: h.square, defended: h.defended, attacker: h.cheapestAttacker })),
    checkmate,
    habit,
  };
}
