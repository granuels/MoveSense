/**
 * HabitsCard.tsx — "Your Habits": the mistakes you keep repeating, across games.
 *
 * Shows each habit spotted so far (habits.ts decides; useHabits remembers)
 * with how many times it happened, and one tip for the most frequent one,
 * because fixing ONE habit at a time works best. Kept compact so it fits in
 * the right column on a laptop screen.
 *
 * "Dumb": the summary arrives via props.
 */
import type { HabitSummary } from "@/hooks/useHabits";
import { Card } from "./Card";

type Props = {
  summary: HabitSummary;
  games: number; // games in which a habit was seen
  onClear: () => void;
};

export function HabitsCard({ summary, games, onClear }: Props) {
  const top = summary[0];
  return (
    <Card title="Your Habits">
      <div className="px-5 pt-1 pb-3 text-sm">
        {!top ? (
          <p className="text-muted">No bad habits spotted yet. I&apos;ll keep watching!</p>
        ) : (
          <>
            <ul className="space-y-1">
              {summary.slice(0, 2).map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3">
                  <span className={h.id === top.id ? "font-semibold" : "text-muted"}>{h.title}</span>
                  <span className="shrink-0 rounded-full bg-gilt/15 px-2 font-display text-xs font-bold text-gilt tabular-nums">
                    {h.times}×
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 font-hand text-[15px] leading-snug text-ink">Tip: {top.tip}</p>
            <p className="mt-1 flex justify-between text-xs text-muted">
              <span>
                Across {games} game{games === 1 ? "" : "s"}
              </span>
              <button onClick={onClear} className="hover:text-ink hover:underline">
                reset
              </button>
            </p>
          </>
        )}
      </div>
    </Card>
  );
}
