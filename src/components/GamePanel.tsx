/**
 * GamePanel.tsx — the side panel: status, move list, and buttons.
 * Also "dumb": it only displays what it's given and reports button clicks.
 *
 * LAYOUT: three stacked sections — status (top), moves (middle, fills the
 * leftover space and scrolls), buttons (bottom).
 *
 * HOW IT MATCHES THE BOARD COLUMN'S HEIGHT (wide screens)
 * The panel's content sits in an `absolute inset-0` layer. Absolutely
 * positioned content doesn't push its parent taller, so the panel simply
 * stretches to the height of the board column next to it — no matter how
 * many moves the list holds — and the list scrolls inside it.
 *
 * MOVE LIST READABILITY
 * Column headers say which side each column is (White / Black, with a colour
 * dot), the newest move is highlighted, and rows are striped. Each move gets
 * its grade symbol (Phase 3) once Stockfish has graded it.
 */
"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { MoveLabel } from "@/lib/chess/classify";
import { MOVE_LABELS } from "./moveLabels";

type Props = {
  statusText: string;
  turn: "w" | "b" | null; // whose move it is, or null when the game is over
  history: string[];
  labels?: (MoveLabel | null)[]; // grade of each move in `history` (null = not graded yet)
  onUndo: () => void;
  onReset: () => void;
  canUndo: boolean;
  children?: ReactNode; // extra sections under the status (move review, game settings)
  className?: string;
};

const Dot = ({ color }: { color: "w" | "b" }) => (
  <span className={`size-2.5 shrink-0 rounded-full ring-1 ring-zinc-400 ${color === "w" ? "bg-white" : "bg-zinc-900"}`} />
);

export function GamePanel({ statusText, turn, history, labels = [], onUndo, onReset, canUndo, children, className = "" }: Props) {
  // Group the flat list ["e4","e5","Nf3","Nc6"] into numbered pairs:
  // 1. e4 e5   2. Nf3 Nc6 — the way chess players read a game.
  const rows: { num: number; white: string; black?: string }[] = [];
  for (let i = 0; i < history.length; i += 2) {
    rows.push({ num: i / 2 + 1, white: history[i], black: history[i + 1] });
  }
  const latest = history.length - 1; // index of the newest move, -1 if none

  // Keep the newest move in view: whenever the history changes, scroll the
  // list to the bottom. useRef gives us a handle on the real DOM element.
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [history.length]);

  // A move plus its grade symbol (★ ✓ ?! ? ??) once Stockfish has graded it.
  const moveCell = (san: string | undefined, index: number) => {
    const label = labels[index];
    return (
      <span className={`justify-self-start rounded px-2 py-0.5 ${index === latest ? "bg-amber-400/25 font-semibold" : ""}`}>
        {san ?? ""}
        {san && label && (
          <span className={`ml-1 text-xs font-bold ${MOVE_LABELS[label].text}`} title={MOVE_LABELS[label].name}>
            {MOVE_LABELS[label].symbol}
          </span>
        )}
      </span>
    );
  };

  return (
    <aside
      className={`relative overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900 ${className}`}
    >
      <div className="flex flex-col md:absolute md:inset-0">
        {/* Status */}
        <div className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">Status</p>
          <div className="mt-1 flex items-center gap-2.5">
            {turn && <Dot color={turn} />}
            <p className="text-lg font-semibold">{statusText}</p>
          </div>
        </div>

        {children}

        {/* Moves: header row + scrolling list */}
        <div className="grid grid-cols-[3rem_1fr_1fr] border-b border-zinc-200 px-3 py-2 text-xs font-medium uppercase tracking-wider text-zinc-500 dark:border-zinc-800">
          <span className="pl-2">#</span>
          <span className="flex items-center gap-1.5 pl-2"><Dot color="w" /> White</span>
          <span className="flex items-center gap-1.5 pl-2"><Dot color="b" /> Black</span>
        </div>
        <div ref={listRef} className="max-h-64 min-h-24 flex-1 overflow-y-auto px-3 py-2 md:max-h-none">
          {rows.length === 0 ? (
            <p className="px-2 py-1 text-sm text-zinc-500">No moves yet. Click or drag a piece to start.</p>
          ) : (
            <ol className="text-[15px] tabular-nums">
              {rows.map((r, i) => (
                <li
                  key={r.num}
                  className="grid grid-cols-[3rem_1fr_1fr] items-center rounded-md py-1 odd:bg-zinc-100 dark:odd:bg-zinc-800/50"
                >
                  <span className="pl-2 text-zinc-500">{r.num}.</span>
                  {moveCell(r.white, i * 2)}
                  {moveCell(r.black, i * 2 + 1)}
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* Buttons */}
        <div className="grid grid-cols-2 gap-2 border-t border-zinc-200 p-4 dark:border-zinc-800">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            Undo
          </button>
          <button
            onClick={onReset}
            className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            New game
          </button>
        </div>
      </div>
    </aside>
  );
}
