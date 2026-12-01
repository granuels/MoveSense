/**
 * GameSettings.tsx — controls for the game: opponent strength, which side
 * you play, and how much help you get:
 *   Guided play – help DURING the game: the who's-winning bar and the
 *                 "Your best moves" panel with its arrows. Off = play on
 *                 your own, like a real game.
 *   AI coach    – Claude's explanation AFTER each of your moves
 *                 (off = no requests, no cost).
 * "Dumb": shows the current values and reports changes upward.
 *
 * Choosing a side starts a new game (switching sides mid-game would hand
 * the bot your position). Changing the strength applies from the bot's next move.
 */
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

export function GameSettings({ settings, onChange }: Props) {
  return (
    <Card title="Settings">
      <div className="flex flex-col gap-4 px-5 pt-2 pb-5">
        {/* Strength */}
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

        {/* Side */}
        <div className="flex items-center justify-between gap-3">
          <span className={label}>Play as</span>
          <div className="grid grid-cols-2 overflow-hidden rounded-md border border-gilt/50 text-sm">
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

        {/* Help */}
        <Switch
          checked={settings.guided}
          onChange={(v) => onChange({ guided: v })}
          title="Guided play"
          hint={settings.guided ? "Best moves and the winning bar are shown" : "You're on your own"}
        />
        <Switch
          checked={settings.coach}
          onChange={(v) => onChange({ coach: v })}
          title="AI coach"
          hint={settings.coach ? "Explains each of your moves" : "No explanations"}
        />
      </div>
    </Card>
  );
}

/** An on/off switch with a one-line explanation of what it currently means. */
function Switch(props: { checked: boolean; onChange: (v: boolean) => void; title: string; hint: string }) {
  const { checked, onChange, title, hint } = props;
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center justify-between gap-3 text-left"
    >
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-accent" : "bg-rule"}`}>
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${checked ? "left-[1.375rem]" : "left-0.5"}`} />
      </span>
    </button>
  );
}
