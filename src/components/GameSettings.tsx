/**
 * GameSettings.tsx — controls for the computer game: opponent strength,
 * which side you play, and engine hints (eval bar, best-move arrow).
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
};

type Props = {
  settings: Settings;
  onChange: (changes: Partial<Settings>) => void;
};

const label = "text-xs font-medium uppercase tracking-wider text-zinc-500";

export function GameSettings({ settings, onChange }: Props) {
  return (
    <div className="flex flex-col gap-4 border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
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
          className="accent-amber-500"
        />
      </label>

      {/* Side */}
      <div className="flex items-center justify-between gap-3">
        <span className={label}>Play as</span>
        <div className="grid grid-cols-2 rounded-lg bg-zinc-100 p-0.5 text-sm dark:bg-zinc-800">
          {(["w", "b"] as const).map((c) => (
            <button
              key={c}
              onClick={() => c !== settings.playerColor && onChange({ playerColor: c })}
              className={`rounded-md px-3 py-1 font-medium transition ${
                settings.playerColor === c
                  ? "bg-white shadow-sm dark:bg-zinc-600"
                  : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              }`}
            >
              {c === "w" ? "White" : "Black"}
            </button>
          ))}
        </div>
      </div>

      {/* Hints */}
      <div className="flex gap-5 text-sm">
        <Toggle checked={settings.showEval} onChange={(v) => onChange({ showEval: v })} text="Eval bar" />
        <Toggle checked={settings.showBestMove} onChange={(v) => onChange({ showBestMove: v })} text="Best move" />
      </div>
    </div>
  );
}

function Toggle({ checked, onChange, text }: { checked: boolean; onChange: (v: boolean) => void; text: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-amber-500" />
      {text}
    </label>
  );
}
