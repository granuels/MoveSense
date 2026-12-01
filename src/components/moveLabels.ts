/**
 * moveLabels.ts — how each move grade LOOKS: its symbol, name and colour.
 * One table shared by the move list and the review card, so they can never
 * disagree. The symbols are the ones chess books have used for a century:
 * "??" blunder, "?" mistake, "?!" inaccuracy. "★" (best) and "✓" (good) are
 * app conventions, like chess.com's review icons.
 */
import type { MoveLabel } from "@/lib/chess/classify";

export const MOVE_LABELS: Record<MoveLabel, { symbol: string; name: string; text: string; badge: string }> = {
  best: { symbol: "★", name: "Best move", text: "text-emerald-600 dark:text-emerald-400", badge: "bg-emerald-500" },
  good: { symbol: "✓", name: "Good move", text: "text-zinc-400 dark:text-zinc-500", badge: "bg-zinc-500" },
  inaccuracy: { symbol: "?!", name: "Inaccuracy", text: "text-amber-500", badge: "bg-amber-500" },
  mistake: { symbol: "?", name: "Mistake", text: "text-orange-600 dark:text-orange-400", badge: "bg-orange-500" },
  blunder: { symbol: "??", name: "Blunder", text: "text-red-600 dark:text-red-400", badge: "bg-red-600" },
};
