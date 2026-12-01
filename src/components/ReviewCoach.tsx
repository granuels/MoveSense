/**
 * ReviewCoach.tsx — the left column of the review page:
 *
 *   GAME REPORT
 *   Hikaru (3440) vs petrgnojek (2730) · 1-0 · Modern Defense
 *   "You were holding well until move 16…"   ← Claude's report (streamed)
 *   ─────────────
 *   16… Nc5 ??  Blunder · better was Nf6      ← the move on the board
 *   Ask the coach  [ chat ]                    ← about the position shown
 *   [ Review another game ]
 *
 * The report waits until Stockfish has graded every move (it needs the
 * whole picture), then streams in like the coach's notes, in handwriting.
 * "Dumb": the report, the move facts and the chat come in through props.
 */
"use client";

import type { CoachNote } from "@/hooks/useCoach";
import type { MoveReview } from "@/lib/chess/review";
import type { GameInfo } from "@/lib/import/pgn";
import { Card } from "./Card";
import { ChatBox } from "./ChatBox";
import { MOVE_LABELS } from "./moveLabels";
import type { ChatMessage } from "@/hooks/useChat";

type Props = {
  info: GameInfo;
  report: CoachNote | null; // null = not started (still grading)
  progress: { done: number; total: number };
  move: { number: number; color: "w" | "b"; san: string; mine: boolean } | null; // the move on the board
  review: MoveReview | null;
  chat: { messages: ChatMessage[]; busy: boolean; suggestions: string[]; onAsk: (q: string) => void };
  onNewGame: () => void;
  className?: string;
};

const RESULT = { "1-0": "1–0", "0-1": "0–1", "1/2-1/2": "½–½", "*": "unfinished" } as const;

export function ReviewCoach({ info, report, progress, move, review, chat, onNewGame, className = "" }: Props) {
  const player = (name: string, elo: number | null) => (
    <b className="font-semibold text-ink">
      {name}
      {elo ? <span className="font-normal text-muted"> ({elo})</span> : null}
    </b>
  );
  return (
    <Card title="Game Report" className={`min-h-0 ${className}`}>
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-5 pt-1 pb-4">
        <p className="text-sm leading-snug text-muted">
          {player(info.white, info.whiteElo)} vs {player(info.black, info.blackElo)} · <b className="text-ink">{RESULT[info.result]}</b>
          {info.opening ? <span className="block truncate text-xs">{info.opening}</span> : null}
        </p>

        {/* The report: its own scroll area so a long one never pushes the chat off screen. */}
        {/* Wide screens: fills the free height and scrolls inside. Phones: just as tall as the text (max 18rem, then scrolls). */}
        <div className="relative lg:min-h-24 lg:flex-1">
          <div data-report={report?.status ?? "waiting"} className="max-h-72 overflow-y-auto pr-1 font-hand text-[15px] leading-normal text-ink lg:absolute lg:inset-0 lg:max-h-none 2xl:text-[17px]">
            {!report && (
              <p className="font-sans text-sm text-muted italic">
                I&apos;ll write your report once every move is graded ({progress.done} / {progress.total})…
              </p>
            )}
            {report?.status === "error" && <p className="font-sans text-sm text-muted">{report.error}</p>}
            {report && report.status !== "error" && !report.text && <p className="animate-pulse font-sans text-sm text-muted">Writing your report…</p>}
            {report?.text.split(/\n\s*\n/).map((para, i) => (
              <p key={i} className="mb-2">
                {para}
              </p>
            ))}
          </div>
        </div>

        <div className="border-t border-rule pt-2 text-sm">
          {move ? (
            <p className="flex flex-wrap items-baseline gap-x-2">
              <b className="tabular-nums">
                {move.number}
                {move.color === "w" ? "." : "…"} {move.san}
              </b>
              <span className="text-xs text-muted">{move.mine ? "your move" : "opponent"}</span>
              {review ? (
                <span className={`font-semibold ${MOVE_LABELS[review.label].text}`}>
                  {MOVE_LABELS[review.label].symbol} {MOVE_LABELS[review.label].name}
                  {review.label !== "best" && review.bestSan ? <span className="font-normal text-muted"> · better was {review.bestSan}</span> : null}
                </span>
              ) : (
                <span className="animate-pulse text-xs text-muted">grading…</span>
              )}
            </p>
          ) : (
            <p className="text-muted">Starting position. Use ◀ ▶ or the arrow keys to step through the game.</p>
          )}
        </div>

        <ChatBox {...chat} />

        <button onClick={onNewGame} className="rounded-md border border-gilt/50 bg-card px-3 py-1.5 text-sm font-semibold text-accent transition hover:bg-wash">
          Review another game
        </button>
      </div>
    </Card>
  );
}
