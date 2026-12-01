/**
 * BestMoves.tsx — "Your best moves": Stockfish's top 3 options on your turn.
 *
 * WHY THIS EXISTS
 * Grading tells you what went wrong AFTER a move. To actually learn, you also
 * need to see the good options BEFORE you move, and the idea behind each:
 * so every option shows its score for you and the line Stockfish expects
 * after it ("then Nc6 Bb5").
 *
 * INTERACTION
 * - Hover (or focus) an option → its arrow is drawn on the board.
 *   With nothing hovered, the board shows option I's arrow.
 * - Click an option → it's played, exactly as if you'd moved the piece.
 * Ranks use Roman numerals (I, II, III): the medieval touch.
 *
 * "Dumb" component: the options come from lib/chess/candidates.ts via props.
 */
import type { Candidate } from "@/lib/chess/candidates";
import { formatScore } from "@/lib/engine/uci";
import { Card } from "./Card";

type Props = {
  state: "off" | "waiting" | "over" | "loading" | "ready"; // guided play off / bot's turn / game over / analysing / options ready
  candidates: Candidate[];
  highlighted: string | null; // uci of the option whose arrow is shown
  onHover: (uci: string | null) => void;
  onPlay: (uci: string) => void;
  onTurnOn: () => void;
};

const ROMAN = ["I", "II", "III", "IV", "V"];

export function BestMoves({ state, candidates, highlighted, onHover, onPlay, onTurnOn }: Props) {
  return (
    <Card title="Your Best Moves">
      <div className="px-4 pt-1 pb-4">
        {state === "off" && (
          <p className="px-1 text-sm text-muted">
            Guided play is off.{" "}
            <button onClick={onTurnOn} className="font-semibold text-accent underline-offset-2 hover:underline">
              Turn it on
            </button>
          </p>
        )}
        {state === "waiting" && <p className="px-1 text-sm text-muted italic">Your options appear when it&apos;s your turn.</p>}
        {state === "over" && <p className="px-1 text-sm text-muted italic">The game is over.</p>}
        {state === "loading" && <p className="animate-pulse px-1 text-sm text-muted">Stockfish is weighing your options…</p>}
        {state === "ready" && (
          <ol className="flex flex-col gap-1.5" onMouseLeave={() => onHover(null)}>
            {candidates.map((c) => (
              <li key={c.uci}>
                <button
                  onClick={() => onPlay(c.uci)}
                  onMouseEnter={() => onHover(c.uci)}
                  onFocus={() => onHover(c.uci)}
                  className={`flex w-full items-center gap-3 rounded-md border px-2.5 py-2 text-left transition ${
                    highlighted === c.uci ? "border-accent/60 bg-accent/8" : "border-transparent hover:bg-wash"
                  }`}
                  title="Click to play this move"
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-full border border-gilt/70 bg-card font-display text-[11px] font-bold text-gilt">
                    {ROMAN[c.rank - 1]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-base font-bold">{c.san}</span>
                      <span className="text-sm font-semibold text-muted tabular-nums">{formatScore(c.score)}</span>
                    </span>
                    {c.line.length > 1 && (
                      <span className="block truncate text-xs text-muted">then {c.line.slice(1).join(" ")}</span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Card>
  );
}
