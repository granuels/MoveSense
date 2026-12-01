/**
 * BestMoves.tsx — "Your best moves": the top 3 options on your turn,
 * as a DROPDOWN (collapsed by default).
 *
 * WHY THIS EXISTS
 * Grading tells you what went wrong AFTER a move. Sometimes you also want
 * to see the good options BEFORE you move, and the idea behind each: every
 * option shows its score for you and the moves expected after it
 * ("then Nc6 Bb5").
 *
 * WHY COLLAPSED BY DEFAULT: seeing the answer before you've thought about
 * it is a crutch; you learn more by choosing a move yourself and reading
 * the coach's note afterwards. So the options (and their arrow on the
 * board) only show when you open the panel, like peeking at a hint.
 * Closed, the card shows one clear button, "Show my best moves ▾";
 * open, a small round ▲ button in the heading hides it again.
 *
 * INTERACTION (while open)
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
  open: boolean;
  onToggle: () => void;
  onHover: (uci: string | null) => void;
  onPlay: (uci: string) => void;
  onTurnOn: () => void;
};

const ROMAN = ["I", "II", "III", "IV", "V"];

export function BestMoves({ state, candidates, highlighted, open, onToggle, onHover, onPlay, onTurnOn }: Props) {
  return (
    <Card
      title="Your Best Moves"
      action={
        open && (
          <button
            onClick={onToggle}
            aria-expanded
            aria-label="Hide best moves"
            title="Hide"
            className="grid size-6 shrink-0 place-items-center rounded-full border border-gilt/60 bg-card text-[10px] text-accent transition hover:bg-wash"
          >
            ▲
          </button>
        )
      }
    >
      <div className="px-4 pt-1 pb-3">
        {/* Closed: one obvious button. Open: the options below. */}
        {!open && (
          <button
            onClick={onToggle}
            aria-expanded={false}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-gilt/60 bg-wash/60 px-3 py-1.5 text-sm font-semibold text-accent transition hover:border-accent/60 hover:bg-wash"
          >
            Show my best moves <span aria-hidden>▾</span>
          </button>
        )}
        {open && state === "off" && (
          <p className="px-1 text-sm text-muted">
            Guided play is off.{" "}
            <button onClick={onTurnOn} className="font-semibold text-accent underline-offset-2 hover:underline">
              Turn it on
            </button>
          </p>
        )}
        {open && state === "waiting" && <p className="px-1 text-sm text-muted italic">Your options appear when it&apos;s your turn.</p>}
        {open && state === "over" && <p className="px-1 text-sm text-muted italic">The game is over.</p>}
        {open && state === "loading" && <p className="animate-pulse px-1 text-sm text-muted">Weighing your options…</p>}
        {open && state === "ready" && (
          <ol className="flex flex-col gap-1" onMouseLeave={() => onHover(null)}>
            {candidates.map((c) => (
              <li key={c.uci}>
                <button
                  onClick={() => onPlay(c.uci)}
                  onMouseEnter={() => onHover(c.uci)}
                  onFocus={() => onHover(c.uci)}
                  className={`flex w-full items-center gap-3 rounded-md border px-2.5 py-1.5 text-left transition ${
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
