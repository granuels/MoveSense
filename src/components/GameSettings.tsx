/**
 * GameSettings.tsx — one "⚙ Settings" button that opens a small panel:
 *
 *   Stockfish strength  ───●───── 1200
 *   Play as             [White|Black]
 *   Guided play  ⬤      AI coach  ⬤
 *
 * WHAT EACH CONTROL MEANS
 *   Strength    – how well Stockfish plays (600–2400).
 *   Play as     – your side. Choosing one starts a new game (switching
 *                 sides mid-game would hand the bot your position).
 *   Guided play – help DURING the game: the who's-winning bar and the
 *                 "Your best moves" panel with its arrows. Off = play on
 *                 your own, like a real game.
 *   AI coach    – Claude's explanation AFTER each of your moves, and the
 *                 chat (off = no requests, no cost).
 *
 * WHY A BUTTON + PANEL (instead of a toolbar): settings change rarely, so
 * they shouldn't take up space on screen all the time. The opponent's
 * strength is already visible on its player bar. One small button works
 * the same on a big monitor and on a phone.
 *
 * "Dumb": shows the current values and reports changes upward. Clicking
 * outside the panel (or pressing Escape) closes it.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_ELO, MIN_ELO } from "@/lib/engine/strength";

export type Settings = {
  elo: number;
  playerColor: "w" | "b";
  guided: boolean;
  coach: boolean;
};

type Props = {
  settings: Settings;
  onChange: (changes: Partial<Settings>) => void;
};

const label = "text-[11px] font-semibold tracking-[0.16em] text-muted uppercase";

export function GameSettings({ settings, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // Close on a click outside the panel, or on Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={boxRef} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-md border border-gilt/50 bg-card px-3 py-1 text-sm font-semibold text-accent shadow-sm transition hover:bg-wash"
      >
        <span aria-hidden>⚙</span> Settings
      </button>
      {open && (
        <div className="card absolute top-full right-0 z-30 mt-2 flex w-[min(18rem,calc(100vw-2rem))] flex-col gap-4 p-4">
          <label className="flex flex-col gap-2">
            <span className="flex items-baseline justify-between">
              <span className={label}>Stockfish strength</span>
              <span className="font-display text-sm font-bold tabular-nums">{settings.elo}</span>
            </span>
            <input
              type="range"
              min={MIN_ELO}
              max={MAX_ELO}
              step={100}
              value={settings.elo}
              onChange={(e) => onChange({ elo: Number(e.target.value) })}
              className="accent-accent"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-3">
              <span className={label}>Play as</span>
              <div className="grid grid-cols-2 overflow-hidden rounded-md border border-gilt/50 bg-card text-sm">
                {(["w", "b"] as const).map((c) => (
                  <button
                    key={c}
                    onClick={() => c !== settings.playerColor && onChange({ playerColor: c })}
                    className={`px-3 py-1 font-semibold transition ${
                      settings.playerColor === c ? "bg-accent text-white" : "text-muted hover:bg-wash hover:text-ink"
                    }`}
                  >
                    {c === "w" ? "White" : "Black"}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-muted">Choosing a side starts a new game.</p>
          </div>

          <div className="flex flex-col gap-2.5 border-t border-rule pt-3">
            <Switch checked={settings.guided} onChange={(v) => onChange({ guided: v })} title="Guided play" hint="Best moves + winning bar" />
            <Switch checked={settings.coach} onChange={(v) => onChange({ coach: v })} title="AI coach" hint="Explains moves, answers questions" />
          </div>
        </div>
      )}
    </div>
  );
}

/** An on/off switch with a one-line hint under its title. */
function Switch(props: { checked: boolean; onChange: (v: boolean) => void; title: string; hint: string }) {
  const { checked, onChange, title, hint } = props;
  return (
    <button role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex items-center justify-between gap-3 text-left">
      <span className="flex flex-col">
        <span className="text-sm font-semibold">{title}</span>
        <span className="text-xs text-muted">{hint}</span>
      </span>
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${checked ? "bg-accent" : "bg-rule"}`}>
        <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${checked ? "left-[1.125rem]" : "left-0.5"}`} />
      </span>
    </button>
  );
}
