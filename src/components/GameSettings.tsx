/**
 * GameSettings.tsx — controls for the computer game: opponent strength,
 * which side you play, engine hints (eval bar, best-move arrow), and whether
 * the AI coach explains your moves (off = no requests, no cost).
 * "Dumb": shows the current values and reports changes upward.
 *
 * Choosing a side starts a new game (switching sides mid-game would hand
 * the bot your position). Changing the strength applies from the bot's next move.
 */
import { MAX_ELO, MIN_ELO } from "@/lib/engine/strength";

export type Settings = {
  elo: number;
  playerColor: "w" | "b";
  showEval: boolean;
  showBestMove: boolean;
  coach: boolean;
};

type Props = {
  settings: Settings;
  onChange: (changes: Partial<Settings>) => void;
};

const label = "text-[11px] font-medium uppercase tracking-[0.14em] text-muted";

export function GameSettings({ settings, onChange }: Props) {
  return (
    <div className="flex shrink-0 flex-col gap-4 border-b border-rule px-6 py-4">
      {/* Strength */}
      <label className="flex flex-col gap-2">
        <span className="flex items-baseline justify-between">
          <span className={label}>Stockfish strength</span>
          <span className="text-sm font-semibold tabular-nums">{settings.elo}</span>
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
        <div className="grid grid-cols-2 border border-rule text-sm">
          {(["w", "b"] as const).map((c) => (
            <button
              key={c}
              onClick={() => c !== settings.playerColor && onChange({ playerColor: c })}
              className={`px-3 py-1 font-medium transition ${
                settings.playerColor === c ? "bg-ink text-paper" : "text-muted hover:text-ink"
              }`}
            >
              {c === "w" ? "White" : "Black"}
            </button>
          ))}
        </div>
      </div>

      {/* Hints */}
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <Toggle checked={settings.showEval} onChange={(v) => onChange({ showEval: v })} text="Eval bar" />
        <Toggle checked={settings.showBestMove} onChange={(v) => onChange({ showBestMove: v })} text="Best move" />
        <Toggle checked={settings.coach} onChange={(v) => onChange({ coach: v })} text="AI coach" />
      </div>
    </div>
  );
}

function Toggle({ checked, onChange, text }: { checked: boolean; onChange: (v: boolean) => void; text: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-ink" />
      {text}
    </label>
  );
}
