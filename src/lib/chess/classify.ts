/**
 * classify.ts — grades ONE move: best / good / inaccuracy / mistake / blunder.
 *
 * THE IDEA
 * Stockfish scores the position BEFORE the move and the position AFTER it.
 * If the move made the mover's situation much worse, it was a bad move.
 * How much worse decides the grade.
 *
 * WHY "WINNING CHANCES" AND NOT RAW CENTIPAWNS
 * Dropping 3 pawns of evaluation is a disaster in an equal position, but
 * almost meaningless when you're already 9 pawns up (you're still winning).
 * So, like Lichess, we first convert each score to "winning chances" (0–100,
 * using the same curve as the eval bar) and grade the DROP in chances:
 *    drop ≥ 15 → blunder,  ≥ 10 → mistake,  ≥ 5 → inaccuracy,  else good.
 * (Lichess uses 0.3 / 0.2 / 0.1 on its −1…+1 scale; that's 15 / 10 / 5 on
 * our 0–100 scale.) Playing exactly Stockfish's top move is graded "best".
 * We still report the centipawn loss too, because "you lost 1.8 pawns" is
 * a fact the AI coach (Phase 4) can explain in human terms.
 *
 * POINT OF VIEW (the classic bug source)
 * Engine scores are from the SIDE TO MOVE's view. Before your move, that's
 * you. After your move, it's your OPPONENT — so the "after" score is flipped.
 *
 * Pure function: no React, no engine. Tested in classify.test.ts.
 */
import { cpToWinPercent, type Score } from "@/lib/engine/uci";

export type MoveLabel = "best" | "good" | "inaccuracy" | "mistake" | "blunder";

/** Minimum drop in winning chances (0–100 scale) for each bad grade. */
export const THRESHOLDS = { inaccuracy: 5, mistake: 10, blunder: 15 } as const;

export type MoveClassification = {
  label: MoveLabel;
  winLoss: number; // how many winning-chance points (0–100) the move gave away
  cpLoss: number | null; // centipawns given away; null when a mate score is involved
};

/** Winning chances (0–100) for the SIDE TO MOVE, from a side-to-move score. */
export function winPercent(score: Score): number {
  // "mate 3" = side to move mates → 100. "mate -2" or "mate 0" (already
  // checkmated) = side to move is getting mated → 0.
  if (score.type === "mate") return score.value > 0 ? 100 : 0;
  return cpToWinPercent(score.value);
}

export function classifyMove(input: {
  before: Score; // position before the move, side to move = the mover
  after: Score; // position after the move, side to move = the opponent
  played: string; // the move played, UCI ("e2e4")
  best: string | null; // Stockfish's top move in the "before" position
}): MoveClassification {
  const moverBefore = winPercent(input.before);
  const moverAfter = 100 - winPercent(input.after); // flip: "after" is the opponent's view
  // Clamp at 0: a deeper search sometimes finds the move was even better than
  // expected; that isn't a "negative loss".
  const winLoss = Math.max(0, moverBefore - moverAfter);

  // Mover's view before = b, after = −a, so the loss is b − (−a) = b + a.
  const cpLoss =
    input.before.type === "cp" && input.after.type === "cp"
      ? Math.max(0, input.before.value + input.after.value)
      : null;

  let label: MoveLabel;
  if (input.played === input.best) label = "best";
  else if (winLoss >= THRESHOLDS.blunder) label = "blunder";
  else if (winLoss >= THRESHOLDS.mistake) label = "mistake";
  else if (winLoss >= THRESHOLDS.inaccuracy) label = "inaccuracy";
  else label = "good";

  return { label, winLoss, cpLoss };
}
