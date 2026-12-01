/**
 * CoachPanel.tsx — the left column: everything the coach says.
 *
 * WHY ITS OWN COLUMN
 * The coach is the heart of the app, so it gets a full column beside the
 * board. Your eyes go board → coach → board, like a teacher sitting next to you.
 *
 * WHAT IT SHOWS (all "dumb": everything arrives as props)
 *   - status ("Your move", "Sir Gambit is thinking…", the result),
 *   - your last move with its grade as a coloured "wax seal" that pops in,
 *   - the facts: what it cost, the better move, any piece left hanging,
 *     and a "↺ Retry this move" button after a mistake (Rewind & Retry),
 *   - a retry banner: "Second try: find a better move than Ba6", then
 *     "Better than your first try!" (or "not yet"),
 *   - the coach's note in handwriting under a gold quotation mark (a
 *     decorated first letter was tried, but it split "Ba6" into "B" + "a6"),
 *   - "Ask the coach" (ChatBox), then Undo / New game.
 */
import type { PieceSymbol } from "chess.js";
import type { ChatMessage } from "@/hooks/useChat";
import type { CoachNote } from "@/hooks/useCoach";
import type { MoveLabel } from "@/lib/chess/classify";
import type { MoveReview } from "@/lib/chess/review";
import { Card } from "./Card";
import { ChatBox } from "./ChatBox";
import { MOVE_LABELS } from "./moveLabels";

export type RetryState = {
  firstSan: string; // the move you're retrying
  firstLabel: MoveLabel;
  outcome: "waiting" | "better" | "not-better"; // before your new move / after it
};

type Props = {
  statusText: string;
  turn: "w" | "b" | null; // whose move it is, null = game over
  move: { number: number; san: string; color: "w" | "b" } | null; // your last move
  review: MoveReview | null; // null = still analysing
  coach: CoachNote | null; // null = coach switched off
  retry: RetryState | null;
  onRetry: () => void; // retry your last move
  chat: { messages: ChatMessage[]; busy: boolean; suggestions: string[]; onAsk: (q: string) => void } | null; // null = coach off
  onUndo: () => void;
  onReset: () => void;
  canUndo: boolean;
  className?: string;
};

const PIECE_NAMES: Record<PieceSymbol, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const RETRYABLE = new Set<MoveLabel>(["inaccuracy", "mistake", "blunder"]);

export function CoachPanel(props: Props) {
  const { statusText, turn, move, review, coach, retry, onRetry, chat, onUndo, onReset, canUndo, className = "" } = props;
  return (
    <Card title="The Coach" className={className}>
      <div className="flex flex-1 flex-col gap-3 px-5 pt-2 pb-5">
        {/* Status */}
        <div className="flex items-center gap-2.5 rounded-md bg-wash px-3 py-2">
          {turn && (
            <span className={`size-3 shrink-0 rounded-full ring-1 ring-muted/50 ${turn === "w" ? "bg-white" : "bg-[#1c1730]"}`} />
          )}
          <p className="font-semibold">{statusText}</p>
        </div>

        {retry && <RetryBanner retry={retry} />}

        {!move ? (
          <p className="font-hand text-lg leading-relaxed text-ink">
            Make your first move. I&apos;ll tell you what it does, and how to play even better.
          </p>
        ) : (
          <>
            {/* Your last move + its grade */}
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">Your last move</p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <span className="font-display text-2xl font-bold">
                  {move.number}.{move.color === "b" && ".."} {move.san}
                </span>
                {review ? (
                  <span
                    // key: a new move gets a new element, so the pop animation replays.
                    key={`${move.number}${move.san}`}
                    className={`seal-pop rounded-full px-3 py-1 text-sm font-bold shadow-sm ${MOVE_LABELS[review.label].seal}`}
                  >
                    {MOVE_LABELS[review.label].symbol} {MOVE_LABELS[review.label].name}
                  </span>
                ) : (
                  <span className="animate-pulse text-sm text-muted">grading…</span>
                )}
              </div>
              {review && <Facts review={review} />}
              {review && RETRYABLE.has(review.label) && (
                <button
                  onClick={onRetry}
                  className="mt-2 rounded-md border border-accent/40 bg-accent/8 px-3 py-1 text-sm font-semibold text-accent transition hover:bg-accent/15"
                >
                  ↺ Retry this move
                </button>
              )}
            </div>

            {/* The coach's note */}
            {review && coach && <Note note={coach} />}
          </>
        )}

        {chat && <ChatBox {...chat} />}

        {/* Buttons, pushed to the bottom */}
        <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className="rounded-md border border-gilt/50 bg-card px-3 py-2 text-sm font-semibold transition hover:bg-wash disabled:cursor-not-allowed disabled:opacity-40"
          >
            Undo
          </button>
          <button
            onClick={onReset}
            className="rounded-md bg-accent px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110"
          >
            New game
          </button>
        </div>
      </div>
    </Card>
  );
}

function RetryBanner({ retry }: { retry: RetryState }) {
  const first = (
    <span className="font-bold">
      {retry.firstSan}
      {MOVE_LABELS[retry.firstLabel].symbol}
    </span>
  );
  if (retry.outcome === "waiting") {
    return (
      <p className="rounded-md border border-accent/30 bg-accent/8 px-3 py-2 text-sm">
        ↺ <b>Second try:</b> find a better move than {first}
      </p>
    );
  }
  return retry.outcome === "better" ? (
    <p className="seal-pop rounded-md border border-[#5e8c6a]/40 bg-[#5e8c6a]/10 px-3 py-2 text-sm">
      ✓ <b>Much better</b> than your first try ({first})!
    </p>
  ) : (
    <p className="rounded-md border border-gilt/40 bg-gilt/10 px-3 py-2 text-sm">
      Not better than {first} yet. Retry once more?
    </p>
  );
}

function Facts({ review }: { review: MoveReview }) {
  const cost =
    review.cpLoss !== null ? `${(review.cpLoss / 100).toFixed(1)} pawns` : `${Math.round(review.winLoss)}% winning chances`;
  return (
    <ul className="mt-2 space-y-1 text-sm text-muted">
      {review.label === "best" ? (
        <li>The best move on the board.</li>
      ) : (
        <li>
          {review.label === "good" ? "Solid" : `Cost about ${cost}`}
          {review.bestSan && (
            <>
              {" · "}best was <span className="font-bold text-ink">{review.bestSan}</span>
            </>
          )}
        </li>
      )}
      {review.hanging.map((h) => (
        <li key={h.square} className="font-medium text-signal">
          ⚠ Your {PIECE_NAMES[h.piece]} on {h.square} is {h.defended ? `attacked by a ${PIECE_NAMES[h.cheapestAttacker]}` : "undefended"}
        </li>
      ))}
    </ul>
  );
}

function Note({ note }: { note: CoachNote }) {
  if (note.status === "error") {
    return <p className="rounded-md bg-wash px-3 py-2 text-sm text-muted">{note.error}</p>;
  }
  return (
    <div className="relative rounded-md border border-dashed border-gilt/50 bg-[#fffdf7] px-4 pt-5 pb-3">
      <span aria-hidden className="absolute -top-3 left-3 bg-card px-1 font-display text-4xl leading-none text-gilt">
        “
      </span>
      <p data-coach-note={note.status} className="font-hand text-[15px] leading-normal text-ink 2xl:text-[17px] 2xl:leading-relaxed">
        {note.text || " "}
        {note.status === "streaming" && <span className="ml-1 inline-block animate-pulse text-accent">✒</span>}
      </p>
    </div>
  );
}
