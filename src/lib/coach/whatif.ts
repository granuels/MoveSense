/**
 * whatif.ts — checks the moves a player asks about ("why not Nf3?").
 *
 * THE PROBLEM
 * In the chat, players ask about moves that weren't played. A language model
 * asked "is Nf3 good here?" would guess, and guess wrong. So before Claude
 * answers, OUR CODE finds every move written in the question, and Stockfish
 * judges each one. Claude then explains the verdict, as with the coach note.
 *
 * STEP 1 — findMentionedMoves(question, positions)
 *   Pull out anything that looks like chess notation (Nf3, exd5, O-O, e4…)
 *   and check it's a LEGAL move in one of two positions:
 *     "instead": the position before your last move ("why not Nf3 instead?")
 *     "now":     the current position ("what about Nf3 now?")
 *   Illegal or nonsense tokens are ignored. At most 2 moves are checked.
 *
 * STEP 2 — describeWhatIf(candidate, before, after)
 *   With Stockfish's evaluation of the position before and after the move,
 *   build its fact sheet: grade (same classifier as real moves), score for
 *   the player, the opponent's best reply, and any piece left hanging.
 *
 * Pure. Tested in whatif.test.ts. (Getting the evaluations from Stockfish is
 * the page's job, via useGameAnalysis().evaluate.)
 */
import { SafeSan, SafeScore, SafeSquare } from "./safeText";
import { Chess, type Color } from "chess.js";
import { z } from "zod";
import { classifyMove } from "@/lib/chess/classify";
import { findHangingPieces } from "@/lib/chess/hanging";
import { uciToSan } from "@/lib/chess/review";
import type { Evaluation } from "@/lib/engine/PositionAnalyzer";
import { formatScore } from "@/lib/engine/uci";
import { lineToSan } from "./facts";

export type MentionedMove = {
  san: string; // normalised by chess.js, e.g. "nf3" → "Nf3"
  uci: string;
  when: "instead" | "now";
  mover: Color;
  fenBefore: string;
  fenAfter: string;
};

// Anything shaped like a move: castling, or [piece][from file/rank][x]square[=promotion][+/#].
// Lowercase n, q, r, k are accepted as pieces too ("nf3"): people type that
// in chat. Lowercase b is NOT, because "b4" is a pawn move on the b-file.
const MOVE_TOKEN = /\b(O-O-O|O-O|0-0-0|0-0|[KQRBNkqrn]?[a-h]?[1-8]?x?[a-h][1-8](?:=?[QRBN])?[+#]?)(?![a-z0-9])/g;

export function findMentionedMoves(
  question: string,
  positions: { instead: string | null; now: string },
  max = 2,
): MentionedMove[] {
  const found: MentionedMove[] = [];
  for (const [token] of question.matchAll(MOVE_TOKEN)) {
    const castling = /^[O0]-[O0]/.test(token);
    // "nf3" → "Nf3" (a lowercase piece letter followed by more of a move).
    const text = castling ? token.replace(/0/g, "O") : token.replace(/^[kqrn](?=[a-h1-8x])/, (c) => c.toUpperCase());
    for (const [when, fen] of [
      ["instead", positions.instead],
      ["now", positions.now],
    ] as const) {
      if (!fen) continue;
      const chess = new Chess(fen);
      try {
        const m = chess.move(text, { strict: false });
        const uci = m.from + m.to + (m.promotion ?? "");
        if (!found.some((f) => f.uci === uci && f.when === when)) {
          found.push({ san: m.san, uci, when, mover: m.color, fenBefore: m.before, fenAfter: m.after });
        }
        break; // legal in the first position that fits: don't also check the other
      } catch {
        // not legal here; try the other position
      }
    }
    if (found.length >= max) break;
  }
  return found;
}

const PIECES = ["p", "n", "b", "r", "q", "k"] as const;
export const WhatIfFactSchema = z.object({
  san: SafeSan, // strict formats: see safeText.ts
  when: z.enum(["instead", "now"]),
  grade: z.enum(["best", "good", "inaccuracy", "mistake", "blunder"]),
  evalForPlayer: SafeScore,
  bestSan: SafeSan.nullable(),
  opponentReply: z.array(SafeSan).max(8),
  hanging: z.array(z.object({ piece: z.enum(PIECES), square: SafeSquare })).max(16),
  checkmate: z.boolean(),
});
export type WhatIfFact = z.infer<typeof WhatIfFactSchema>;

/** The fact sheet for one asked-about move. `before`/`after` = evaluations of fenBefore/fenAfter. */
export function describeWhatIf(move: MentionedMove, before: Evaluation, after: Evaluation): WhatIfFact {
  const checkmate = new Chess(move.fenAfter).isCheckmate();
  const { label } = classifyMove({ before: before.score, after: after.score, played: move.uci, best: before.bestMove });
  return {
    san: move.san,
    when: move.when,
    grade: label,
    // after.score is from the opponent's side; flip it to the player's.
    evalForPlayer: checkmate ? "checkmate" : formatScore({ ...after.score, value: -after.score.value }),
    bestSan: before.bestMove ? uciToSan(move.fenBefore, before.bestMove) : null,
    opponentReply: checkmate ? [] : lineToSan(move.fenAfter, after.pv),
    hanging: findHangingPieces(move.fenAfter, move.mover).map((h) => ({ piece: h.piece, square: h.square })),
    checkmate,
  };
}
