/**
 * moveLabels.ts — how each move grade LOOKS: its symbol, name and colours.
 * One table shared by the move list and the coach panel, so they can never
 * disagree. The symbols are the ones chess books have used for a century:
 * "??" blunder, "?" mistake, "?!" inaccuracy. "★" (best) and "✓" (good) are
 * app conventions, like chess.com's review icons.
 *   text – colour of the symbol in the move list
 *   seal – the coloured "wax seal" badge in the coach panel
 */
import type { MoveLabel } from "@/lib/chess/classify";

export const MOVE_LABELS: Record<MoveLabel, { symbol: string; name: string; text: string; seal: string }> = {
  best: { symbol: "★", name: "Best move", text: "text-accent", seal: "bg-accent text-white" },
  good: { symbol: "✓", name: "Good move", text: "text-muted", seal: "bg-[#5e8c6a] text-white" },
  inaccuracy: { symbol: "?!", name: "Inaccuracy", text: "text-gilt", seal: "bg-gilt text-white" },
  mistake: { symbol: "?", name: "Mistake", text: "text-[#c2622d]", seal: "bg-[#c2622d] text-white" },
  blunder: { symbol: "??", name: "Blunder", text: "text-signal", seal: "bg-signal text-white" },
};
