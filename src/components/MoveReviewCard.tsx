/**
 * MoveReviewCard.tsx — "how was my last move?" in the side panel.
 * "Dumb" display: it gets YOUR most recent move and its review (or null
 * while Stockfish is still analysing) and shows the facts:
 *   - the grade (Best / Good / Inaccuracy / Mistake / Blunder),
 *   - how much it cost (pawns, or winning chances when a mate is involved),
 *   - what Stockfish would have played instead,
 *   - any of your pieces the move left hanging.
 * These are exactly the facts the AI coach will explain in Phase 4; for now
 * they're shown as-is.
 */
import type { PieceSymbol } from "chess.js";
import type { MoveReview } from "@/lib/chess/review";
import { MOVE_LABELS } from "./moveLabels";

type Props = {
  move: { number: number; san: string; color: "w" | "b" } | null; // your last move, null if none yet
  review: MoveReview | null; // null = still analysing
};

const PIECE_NAMES: Record<PieceSymbol, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

export function MoveReviewCard({ move, review }: Props) {
  return (
    <div className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
      <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">Your last move</p>
      {!move ? (
        <p className="mt-1 text-sm text-zinc-500">Make a move and Stockfish will grade it here.</p>
      ) : (
        <>
          <div className="mt-1 flex items-center gap-2.5">
            <span className="text-lg font-semibold tabular-nums">
              {move.number}.{move.color === "b" && ".."} {move.san}
            </span>
            {review ? (
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold text-white ${MOVE_LABELS[review.label].badge}`}>
                {MOVE_LABELS[review.label].symbol} {MOVE_LABELS[review.label].name}
              </span>
            ) : (
              <span className="animate-pulse text-sm text-zinc-500">analysing…</span>
            )}
          </div>
          {review && <Details review={review} />}
        </>
      )}
    </div>
  );
}

function Details({ review }: { review: MoveReview }) {
  const cost =
    review.cpLoss !== null
      ? `${(review.cpLoss / 100).toFixed(1)} pawns`
      : `${Math.round(review.winLoss)}% winning chances`; // mate scores have no pawn value
  return (
    <ul className="mt-2 space-y-1 text-sm text-zinc-600 dark:text-zinc-400">
      {review.label === "best" ? (
        <li>Stockfish&apos;s top choice.</li>
      ) : (
        <li>
          {review.label === "good" ? "Fine" : `Cost about ${cost}`}
          {review.bestSan && (
            <>
              {" · "}best was <span className="font-semibold text-zinc-900 dark:text-zinc-100">{review.bestSan}</span>
            </>
          )}
        </li>
      )}
      {review.hanging.map((h) => (
        <li key={h.square} className="text-red-600 dark:text-red-400">
          ⚠ Left your {PIECE_NAMES[h.piece]} on {h.square} {h.defended ? `attacked by a ${PIECE_NAMES[h.cheapestAttacker]}` : "undefended"}
        </li>
      ))}
    </ul>
  );
}
