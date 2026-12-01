/**
 * GameSettings.tsx — controls for the game: opponent strength, which side
 * you play, and what help you get:
 *   Eval bar – the who's-winning bar beside the board
 *   Hints    – the "Your best moves" panel and its arrows
 *   AI coach – Claude's explanation of your moves (off = no requests, no cost)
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
  showEval: boolean;
  hints: boolean;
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
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <Toggle checked={settings.showEval} onChange={(v) => onChange({ showEval: v })} text="Eval bar" />
          <Toggle checked={settings.hints} onChange={(v) => onChange({ hints: v })} text="Hints" />
          <Toggle checked={settings.coach} onChange={(v) => onChange({ coach: v })} text="AI coach" />
        </div>
      </div>
    </Card>
  );
}

function Toggle({ checked, onChange, text }: { checked: boolean; onChange: (v: boolean) => void; text: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-accent" />
      {text}
    </label>
  );
}
