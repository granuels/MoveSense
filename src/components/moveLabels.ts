/**
 * moveLabels.ts — how each move grade LOOKS: its symbol, name and colour.
 * One table shared by the move list and the review card, so they can never
 * disagree. The symbols are the ones chess books have used for a century:
 * "??" blunder, "?" mistake, "?!" inaccuracy. "★" (best) and "✓" (good) are
 * app conventions, like chess.com's review icons.
 * Colour is used sparingly (the "editorial" look): the accent blue for best
 * moves, the signal red for mistakes and blunders, plain ink/grey otherwise.
 */
import type { MoveLabel } from "@/lib/chess/classify";

export const MOVE_LABELS: Record<MoveLabel, { symbol: string; name: string; text: string }> = {
  best: { symbol: "★", name: "Best move", text: "text-accent" },
  good: { symbol: "✓", name: "Good move", text: "text-muted" },
  inaccuracy: { symbol: "?!", name: "Inaccuracy", text: "text-ink" },
  mistake: { symbol: "?", name: "Mistake", text: "text-signal" },
  blunder: { symbol: "??", name: "Blunder", text: "text-signal" },
};
