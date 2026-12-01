/**
 * MoveList.tsx — the game's moves, numbered in pairs (1. e4 e5  2. Nf3 Nc6),
 * each with its grade symbol (★ ✓ ?! ? ??) once Stockfish has graded it.
 * The newest move is highlighted and the list scrolls itself to the bottom.
 *
 * REWIND & RETRY: your inaccuracies, mistakes and blunders are clickable
 * (with a ↺). Clicking one takes the game back to just before it, so you can
 * try a better move there.
 *
 * REVIEW MODE (the /review page): pass `current` + `onSelect` and EVERY
 * move becomes a button that jumps the board to it; the selected move is
 * highlighted (instead of the newest) and kept in view.
 *
 * HOW IT FITS THE COLUMN (wide screens)
 * The list sits in an `absolute inset-0` layer inside a flex-1 box. Absolute
 * content doesn't make its parent taller, so a long game scrolls INSIDE the
 * list instead of stretching the whole page. On narrow screens it's a normal
 * box with a maximum height.
 */
"use client";

import { useEffect, useRef } from "react";
import type { MoveLabel } from "@/lib/chess/classify";
import { Card } from "./Card";
import { MOVE_LABELS } from "./moveLabels";

type Props = {
  history: string[]; // ["e4", "e5", "Nf3", …]
  labels: (MoveLabel | null)[]; // grade of each move (null = not graded yet)
  canRetry?: (index: number) => boolean; // is this one of YOUR mistakes?
  onRetry?: (index: number) => void; // go back to just before move `index`
  current?: number; // review mode: the selected move's index (-1 = start position)
  onSelect?: (index: number) => void; // review mode: show the position after move `index`
  className?: string;
};

const Dot = ({ color }: { color: "w" | "b" }) => (
  <span className={`size-2.5 shrink-0 rounded-full ring-1 ring-muted/60 ${color === "w" ? "bg-white" : "bg-[#1c1730]"}`} />
);

export function MoveList({ history, labels, canRetry, onRetry, current, onSelect, className = "" }: Props) {
  const rows: { num: number; white: string; black?: string }[] = [];
  for (let i = 0; i < history.length; i += 2) rows.push({ num: i / 2 + 1, white: history[i], black: history[i + 1] });
  const highlighted = current ?? history.length - 1;

  const listRef = useRef<HTMLDivElement>(null);
  // Keep the highlighted move in view (the newest while playing).
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    if (current === undefined) list.scrollTo({ top: list.scrollHeight });
    else {
      // Scroll only the LIST (scrollIntoView could also scroll the page).
      const cell = list.querySelector("[data-current]")?.getBoundingClientRect();
      const box = list.getBoundingClientRect();
      if (cell && cell.top < box.top) list.scrollTop += cell.top - box.top - 8;
      else if (cell && cell.bottom > box.bottom) list.scrollTop += cell.bottom - box.bottom + 8;
    }
  }, [history.length, current]);

  const cell = (san: string | undefined, index: number) => {
    const label = labels[index];
    const content = (
      <>
        {san ?? ""}
        {san && label && (
          <span className={`ml-1 text-xs font-bold ${MOVE_LABELS[label].text}`} title={MOVE_LABELS[label].name}>
            {MOVE_LABELS[label].symbol}
          </span>
        )}
      </>
    );
    const isCurrent = index === highlighted;
    const base = `justify-self-start rounded px-2 py-0.5 ${isCurrent ? "bg-gilt/20 font-bold" : ""}`;
    if (san && onSelect) {
      return (
        <button
          onClick={() => onSelect(index)}
          data-current={isCurrent || undefined}
          aria-current={isCurrent || undefined}
          className={`${base} text-left transition hover:bg-accent/10`}
        >
          {content}
        </button>
      );
    }
    if (san && onRetry && canRetry?.(index)) {
      return (
        <button
          onClick={() => onRetry(index)}
          title="Go back and retry this move"
          className={`${base} group text-left transition hover:bg-accent/10`}
        >
          {content}
          <span className="ml-1 text-xs text-accent opacity-50 group-hover:opacity-100">↺</span>
        </button>
      );
    }
    return <span className={base}>{content}</span>;
  };

  return (
    <Card title="Moves" className={className}>
      <div className="grid grid-cols-[2.5rem_1fr_1fr] px-4 pt-1 pb-1 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">
        <span className="pl-2">#</span>
        <span className="flex items-center gap-1.5 pl-2"><Dot color="w" /> White</span>
        <span className="flex items-center gap-1.5 pl-2"><Dot color="b" /> Black</span>
      </div>
      <div className="relative min-h-16 flex-1">
        <div ref={listRef} className="max-h-64 overflow-y-auto px-4 pb-3 lg:absolute lg:inset-0 lg:max-h-none">
          {rows.length === 0 ? (
            <p className="px-2 py-1 text-sm text-muted">No moves yet.</p>
          ) : (
            <ol className="text-[15px] tabular-nums">
              {rows.map((r, i) => (
                <li key={r.num} className="grid grid-cols-[2.5rem_1fr_1fr] items-center rounded py-0.5 odd:bg-wash">
                  <span className="pl-2 text-muted">{r.num}.</span>
                  {cell(r.white, i * 2)}
                  {cell(r.black, i * 2 + 1)}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </Card>
  );
}
