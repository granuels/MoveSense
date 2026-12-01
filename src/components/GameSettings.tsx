/**
 * GameSettings.tsx — the settings toolbar in the page header:
 *
 *   Stockfish 1200 · you play White [Change]   Guided play ⬤   AI coach ⬤
 *
 * WHAT EACH CONTROL MEANS
 *   Change      – opens a small panel: opponent strength + White/Black.
 *   Guided play – help DURING the game: the who's-winning bar and the
 *                 "Your best moves" panel with its arrows. Off = play on
 *                 your own, like a real game.
 *   AI coach    – Claude's explanation AFTER each of your moves, and the
 *                 chat (off = no requests, no cost).
 * "Dumb": shows the current values and reports changes upward.
 *
 * WHY IN THE HEADER: the header row is wide and was nearly empty, while the
 * side columns were running out of height on laptop screens. Settings
 * change rarely, so a slim toolbar suits them.
 *
 * Choosing a side starts a new game (switching sides mid-game would hand
 * the bot your position). Changing the strength applies from the bot's next move.
 */
"use client";

import { useState } from "react";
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
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
      {/* Opponent summary + the Change panel */}
      <div className="relative flex items-center gap-2">
        <span>
          Stockfish <b className="font-display">{settings.elo}</b> · you play{" "}
          <b>{settings.playerColor === "w" ? "White" : "Black"}</b>
        </span>
        <button
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="rounded-md border border-gilt/50 bg-card px-2.5 py-0.5 font-semibold text-accent transition hover:bg-wash"
        >
          {open ? "Done" : "Change"}
        </button>
        {open && (
          <div className="card absolute top-full right-0 z-20 mt-2 w-72 p-4 sm:left-0 sm:right-auto">
            <OpponentControls settings={settings} onChange={onChange} />
          </div>
        )}
      </div>

      <Switch checked={settings.guided} onChange={(v) => onChange({ guided: v })} title="Guided play" hint="Best moves + winning bar" />
      <Switch checked={settings.coach} onChange={(v) => onChange({ coach: v })} title="AI coach" hint="Explains moves, answers questions" />
    </div>
  );
}

/** Strength slider + White/Black choice (shown after "Change"). */
function OpponentControls({ settings, onChange }: Props) {
  return (
    <div className="flex flex-col gap-3">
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
  );
}

/** An on/off switch; the hint (what it does) shows as a tooltip. */
function Switch(props: { checked: boolean; onChange: (v: boolean) => void; title: string; hint: string }) {
  const { checked, onChange, title, hint } = props;
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      title={`${hint} (${checked ? "on" : "off"})`}
      className="flex items-center gap-2 font-semibold"
    >
      {title}
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${checked ? "bg-accent" : "bg-rule"}`}>
        <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${checked ? "left-[1.125rem]" : "left-0.5"}`} />
      </span>
    </button>
  );
}
