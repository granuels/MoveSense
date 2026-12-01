/**
 * GameSettings.tsx — the game's controls:
 *
 *   Sir Gambit's strength  ───●───── 1200
 *   Play as                [White|Black]
 *   Guided play  ⬤         AI coach  ⬤
 *
 * WHAT EACH CONTROL MEANS
 *   Strength    – how well the opponent plays (600–2400).
 *   Play as     – your side. Choosing one starts a new game (switching
 *                 sides mid-game would hand the bot your position).
 *   Guided play – help DURING the game: the who's-winning bar and the
 *                 "Your best moves" panel. Off = play on your own.
 *   AI coach    – Claude's explanation AFTER each of your moves, and the
 *                 chat (off = no requests, no cost).
 *
 * TWO WAYS TO SHOW THE SAME CONTROLS
 *   <GameSettingsCard>   – always visible, in the right-hand column
 *                          (tablets, laptops, monitors): you can see at a
 *                          glance what's on and flip it in one click.
 *   <GameSettingsButton> – "⚙ Settings" + a pop-up panel, for PHONES only,
 *                          where screen space is too tight for a card.
 * page.tsx renders both; CSS (md:hidden / hidden md:flex) shows just one.
 *
 * "Dumb": shows the current values and reports changes upward.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { BOT_NAME } from "@/lib/bot";
import { MAX_ELO, MIN_ELO } from "@/lib/engine/strength";
import { Card } from "./Card";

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

/** Always-visible version (tablets and up). */
export function GameSettingsCard({ className = "", ...props }: Props & { className?: string }) {
  return (
    <Card title="Game" className={className}>
      <div className="px-5 pt-2 pb-4">
        <Controls {...props} />
      </div>
    </Card>
  );
}

/** Phone version: a button that opens the same controls in a small panel. */
export function GameSettingsButton({ className = "", ...props }: Props & { className?: string }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // Close on a tap outside the panel, or on Escape.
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
    <div ref={boxRef} className={`relative ${className}`}>
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-md border border-gilt/50 bg-card px-3 py-1 text-sm font-semibold text-accent shadow-sm transition hover:bg-wash"
      >
        <span aria-hidden>⚙</span> Settings
      </button>
      {open && (
        <div className="card absolute top-full right-0 z-30 mt-2 w-[min(18rem,calc(100vw-2rem))] p-4">
          <Controls {...props} />
        </div>
      )}
    </div>
  );
}

/** The controls themselves, shared by both versions. */
function Controls({ settings, onChange }: Props) {
  return (
    <div className="flex flex-col gap-3.5">
      <label className="flex flex-col gap-1.5">
        <span className="flex items-baseline justify-between">
          <span className={label}>{BOT_NAME}&apos;s strength</span>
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

      <div className="flex items-center justify-between gap-3" title="Choosing a side starts a new game">
        <span className={label}>Play as</span>
        <div className="grid grid-cols-2 overflow-hidden rounded-md border border-gilt/50 bg-card text-sm">
          {(["w", "b"] as const).map((c) => (
            <button
              key={c}
              onClick={() => c !== settings.playerColor && onChange({ playerColor: c })}
              className={`px-3 py-0.5 font-semibold transition ${
                settings.playerColor === c ? "bg-accent text-white" : "text-muted hover:bg-wash hover:text-ink"
              }`}
            >
              {c === "w" ? "White" : "Black"}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2.5 border-t border-rule pt-3">
        <Switch checked={settings.guided} onChange={(v) => onChange({ guided: v })} title="Guided play" hint="Best moves + winning bar" />
        <Switch checked={settings.coach} onChange={(v) => onChange({ coach: v })} title="AI coach" hint="Notes on your moves + chat" />
      </div>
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
