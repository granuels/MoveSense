/**
 * ReviewSummary.tsx — the numbers of the review, side by side for you and
 * your opponent, plus the clickable turning points:
 *
 *            You      Opponent
 *   Accuracy 78%      84%
 *   ★ Best   12       15
 *   ✓ Good   …
 *   ?! ? ??  …
 *
 *   TURNING POINTS
 *   ?? 16… Nc5  you · better was Nf6       ← click to see it on the board
 *
 * While Stockfish is still working it shows a progress bar instead
 * ("Grading moves… 34 / 80"), because half-finished numbers would mislead.
 * "Dumb": all numbers come from lib/chess/gameSummary.ts via props.
 */
import type { MoveLabel } from "@/lib/chess/classify";
import type { SideSummary, TurningPoint } from "@/lib/chess/gameSummary";
import { Card } from "./Card";
import { MOVE_LABELS } from "./moveLabels";

type Props = {
  progress: { done: number; total: number };
  you: SideSummary;
  opponent: SideSummary;
  youColor: "w" | "b";
  onSwapSides: () => void; // "I was the other side" (for pasted PGNs)
  turningPoints: TurningPoint[];
  selected: number; // index of the move on the board (-1 = start)
  onSelect: (moveIndex: number) => void;
};

const ROWS: MoveLabel[] = ["best", "good", "inaccuracy", "mistake", "blunder"];

export function ReviewSummary({ progress, you, opponent, youColor, onSwapSides, turningPoints, selected, onSelect }: Props) {
  const complete = progress.done >= progress.total;
  return (
    <Card title="Summary">
      <div className="flex flex-col gap-3 px-5 pt-1 pb-4">
        {!complete ? (
          <div className="flex flex-col gap-1.5">
            <p className="text-sm text-muted">
              Grading moves… <b className="text-ink tabular-nums">{progress.done}</b> / {progress.total}
            </p>
            <div className="h-1.5 overflow-hidden rounded-full bg-rule">
              <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
            </div>
          </div>
        ) : (
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
                <th className="text-left font-semibold" />
                <th className="w-14 text-right font-semibold">You</th>
                <th className="w-16 text-right font-semibold">Them</th>
              </tr>
            </thead>
            <tbody>
              <tr className="font-display text-base font-bold">
                <td className="py-1 text-left font-sans text-sm font-semibold text-muted">Accuracy</td>
                <td className="text-right">{you.accuracy === null ? "—" : `${Math.round(you.accuracy)}%`}</td>
                <td className="text-right">{opponent.accuracy === null ? "—" : `${Math.round(opponent.accuracy)}%`}</td>
              </tr>
              {ROWS.map((r) => (
                <tr key={r}>
                  <td className="text-left whitespace-nowrap">
                    <span className={`inline-block w-5 text-xs font-bold ${MOVE_LABELS[r].text}`}>{MOVE_LABELS[r].symbol}</span>
                    {MOVE_LABELS[r].name.replace(" move", "")}
                  </td>
                  <td className="text-right">{you.counts[r]}</td>
                  <td className="text-right">{opponent.counts[r]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {complete && (
          <p className="-mt-1 text-xs text-muted">
            You played {youColor === "w" ? "White" : "Black"}.{" "}
            <button onClick={onSwapSides} className="font-semibold text-accent hover:underline">
              Wrong side? Switch
            </button>
          </p>
        )}

        <div className="flex flex-col gap-1">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">Turning points</p>
          {!complete && <p className="text-sm text-muted italic">Found once every move is graded.</p>}
          {complete && turningPoints.length === 0 && <p className="text-sm text-muted">None: nobody made a big mistake. Nicely played!</p>}
          {complete &&
            turningPoints.map((t) => {
              const mine = t.color === youColor;
              return (
                <button
                  key={t.index}
                  onClick={() => onSelect(t.index)}
                  className={`flex items-baseline gap-2 rounded-md border px-2 py-1 text-left text-sm transition ${
                    selected === t.index ? "border-accent/60 bg-accent/8" : "border-transparent hover:bg-wash"
                  }`}
                >
                  <span className={`w-5 shrink-0 text-xs font-bold ${MOVE_LABELS[t.label].text}`}>{MOVE_LABELS[t.label].symbol}</span>
                  <span className="font-bold whitespace-nowrap tabular-nums">
                    {t.moveNumber}
                    {t.color === "w" ? "." : "…"} {t.san}
                  </span>
                  <span className="min-w-0 truncate text-xs text-muted">
                    {mine ? "you" : "opponent"}
                    {t.bestSan ? ` · better ${t.bestSan}` : ""}
                  </span>
                </button>
              );
            })}
        </div>
      </div>
    </Card>
  );
}
