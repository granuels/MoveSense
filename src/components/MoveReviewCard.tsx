/**
 * MoveReviewCard.tsx — "how was my last move?" in the side panel.
 * "Dumb" display: it gets YOUR most recent move and its review (or null
 * while Stockfish is still analysing) and shows the facts:
 *   - the grade (Best / Good / Inaccuracy / Mistake / Blunder),
 *   - how much it cost (pawns, or winning chances when a mate is involved),
 *   - what Stockfish would have played instead,
 *   - any of your pieces the move left hanging.
 * Under the facts, the AI coach's explanation of them (Phase 4) streams in
 * word by word, with a blinking cursor while it's still being written.
 */
import type { PieceSymbol } from "chess.js";
import type { MoveReview } from "@/lib/chess/review";
import type { CoachNote } from "@/hooks/useCoach";
import { MOVE_LABELS } from "./moveLabels";

type Props = {
  move: { number: number; san: string; color: "w" | "b" } | null; // your last move, null if none yet
  review: MoveReview | null; // null = still analysing
  coach: CoachNote | null; // null = coach switched off (or no move yet)
};

const PIECE_NAMES: Record<PieceSymbol, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

export function MoveReviewCard({ move, review, coach }: Props) {
  return (
    // min-h-0 + overflow: on wide screens, if a long explanation doesn't fit,
    // this section scrolls instead of pushing the buttons off the panel.
    <div className="min-h-0 shrink overflow-y-auto border-b border-rule px-6 py-4">
      <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Your last move</p>
      {!move ? (
        <p className="mt-1 text-sm text-muted">Make a move and Stockfish will grade it here.</p>
      ) : (
        <>
          <div className="mt-1 flex items-center gap-2.5">
            <span className="text-lg font-semibold tabular-nums">
              {move.number}.{move.color === "b" && ".."} {move.san}
            </span>
            {review ? (
              <span className={`text-sm font-semibold ${MOVE_LABELS[review.label].text}`}>
                {MOVE_LABELS[review.label].symbol} {MOVE_LABELS[review.label].name}
              </span>
            ) : (
              <span className="animate-pulse text-sm text-muted">analysing…</span>
            )}
          </div>
          {review && <Details review={review} />}
          {review && coach && <Coach note={coach} />}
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
    <ul className="mt-2 space-y-1 text-sm text-muted">
      {review.label === "best" ? (
        <li>Stockfish&apos;s top choice.</li>
      ) : (
        <li>
          {review.label === "good" ? "Fine" : `Cost about ${cost}`}
          {review.bestSan && (
            <>
              {" · "}best was <span className="font-semibold text-ink">{review.bestSan}</span>
            </>
          )}
        </li>
      )}
      {review.hanging.map((h) => (
        <li key={h.square} className="text-signal">
          ⚠ Left your {PIECE_NAMES[h.piece]} on {h.square} {h.defended ? `attacked by a ${PIECE_NAMES[h.cheapestAttacker]}` : "undefended"}
        </li>
      ))}
    </ul>
  );
}

function Coach({ note }: { note: CoachNote }) {
  return (
    <div className="mt-3 border-l-2 border-accent pl-3">
      <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Coach</p>
      {note.status === "error" ? (
        <p className="mt-1 text-sm text-muted">{note.error}</p>
      ) : (
        <p className="mt-1 text-sm leading-relaxed text-ink">
          {note.text}
          {note.status === "streaming" && <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-accent align-middle" />}
        </p>
      )}
    </div>
  );
}
