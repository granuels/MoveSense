/**
 * EvalBar.tsx — the vertical "who's winning" bar beside the board.
 * "Dumb" display: it receives a score (White's point of view) and draws it.
 *
 * HOW TO READ IT: the white part is White's share. Half-and-half = equal.
 * The number shows at the end of the side that's ahead, e.g. "+1.20"
 * (White is up about a pawn and a fifth) or "M3" (White mates in 3).
 *
 * The white part grows from YOUR side of the board: from the bottom when you
 * play White, from the top when the board is flipped. The height change is
 * animated (CSS transition) so the bar glides as the engine thinks deeper.
 */
import { formatScore, whiteBarPercent, type Score } from "@/lib/engine/uci";

type Props = {
  score: Score | null; // null = no evaluation yet
  orientation: "white" | "black";
  result?: "1-0" | "0-1" | "½-½"; // game over: the bar shows the result instead of a score
};

export function EvalBar({ score, orientation, result }: Props) {
  const whitePct = result ? { "1-0": 100, "0-1": 0, "½-½": 50 }[result] : score ? whiteBarPercent(score) : 50;
  const labelText = result ?? (score ? formatScore(score).replace("+", "") : null);
  const whiteAhead = whitePct >= 50;
  const whiteAtBottom = orientation === "white";
  // The label sits at the ahead side's end: White's end is the bottom when White is at the bottom.
  const labelAtBottom = whiteAhead === whiteAtBottom;

  return (
    <div
      className="relative w-7 shrink-0 overflow-hidden rounded-md bg-[#2d2547] ring-2 ring-gilt/50"
      role="meter"
      aria-label="Engine evaluation"
      aria-valuenow={Math.round(whitePct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`absolute inset-x-0 bg-[#fcfaf5] transition-[height] duration-500 ease-out ${whiteAtBottom ? "bottom-0" : "top-0"}`}
        style={{ height: `${whitePct}%` }}
      />
      {labelText && (
        <span
          className={`absolute inset-x-0 text-center text-[9px] font-bold leading-none tracking-tighter ${
            labelAtBottom ? "bottom-1.5" : "top-1.5"
          } ${whiteAhead ? "text-[#2d2547]" : "text-[#fcfaf5]"}`}
        >
          {labelText}
        </span>
      )}
    </div>
  );
}
