/**
 * GamePanel.tsx — the side panel: status line, move list, and buttons.
 * Also "dumb": it only displays what it's given and reports button clicks.
 */
"use client";

type Props = {
  statusText: string;
  history: string[];
  onUndo: () => void;
  onReset: () => void;
};

export function GamePanel({ statusText, history, onUndo, onReset }: Props) {
  // Group the flat list ["e4","e5","Nf3","Nc6"] into numbered pairs:
  // 1. e4 e5   2. Nf3 Nc6 — the way chess players read a game.
  const rows: { num: number; white: string; black?: string }[] = [];
  for (let i = 0; i < history.length; i += 2) {
    rows.push({ num: i / 2 + 1, white: history[i], black: history[i + 1] });
  }

  return (
    <aside className="flex w-full flex-col gap-4 rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 md:w-72">
      <p className="text-lg font-semibold">{statusText}</p>

      <ol className="max-h-80 overflow-y-auto font-mono text-sm">
        {rows.length === 0 && <li className="text-zinc-500">No moves yet — drag a piece.</li>}
        {rows.map((r) => (
          <li key={r.num} className="grid grid-cols-[2.5rem_1fr_1fr]">
            <span className="text-zinc-500">{r.num}.</span>
            <span>{r.white}</span>
            <span>{r.black ?? ""}</span>
          </li>
        ))}
      </ol>

      <div className="flex gap-2">
        <button onClick={onUndo} className="flex-1 rounded-md border border-zinc-300 px-3 py-2 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
          Undo
        </button>
        <button onClick={onReset} className="flex-1 rounded-md bg-zinc-900 px-3 py-2 text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300">
          New game
        </button>
      </div>
    </aside>
  );
}
