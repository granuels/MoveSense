/**
 * PlayerBar.tsx — the strip above / below the board (like chess.com):
 *   [colour badge] Name  ·  pieces this player has captured  ·  +N lead
 * "Dumb" display only: it gets the captured list and the advantage as props.
 *
 * WHY "+N" ONLY ON ONE SIDE
 * Chess players show the material lead once, next to whoever is ahead.
 * `advantage` is from White's point of view (+ = White ahead), so the bar
 * flips the sign for Black.
 *
 * THE BADGE is a small heraldic shield in the player's colour; a gold
 * outline and a "to move" tag show whose turn it is.
 *
 * WHY SAME-TYPE PIECES OVERLAP
 * Captured pieces are grouped by type (pawns, then knights, …) and each group
 * is drawn slightly stacked, so 6 pawns take little room and the groups are
 * easy to count at a glance.
 */
import type { PieceSymbol } from "chess.js";
import { pieceUrl } from "./boardTheme";

type Props = {
  name: string;
  color: "w" | "b";
  captured: PieceSymbol[]; // OPPONENT pieces this player has taken, sorted
  advantage: number; // White's point of view
  active: boolean; // is it this player's turn?
  detail?: string; // small grey text after the name, e.g. the bot's rating
  thinking?: boolean; // show a "thinking…" indicator
};

export function PlayerBar({ name, color, captured, advantage, active, detail, thinking }: Props) {
  const lead = color === "w" ? advantage : -advantage;
  const victimColor = color === "w" ? "b" : "w"; // captured pieces are the opponent's colour

  // Group ["p","p","n"] → [["p","p"],["n"]] (the list is already sorted by type).
  const groups: PieceSymbol[][] = [];
  for (const p of captured) {
    const g = groups.at(-1);
    if (g && g[0] === p) g.push(p);
    else groups.push([p]);
  }

  return (
    <div className="flex h-10 items-center gap-3">
      {/* Shield badge in the player's colour; gold outline when it's their turn. */}
      <svg viewBox="0 0 24 28" className="h-8 w-7 shrink-0" aria-hidden>
        <path
          d="M12 1 L22 4.5 V13 C22 20 17.5 24.5 12 27 C6.5 24.5 2 20 2 13 V4.5 Z"
          fill={color === "w" ? "#fcfaf5" : "#1c1730"}
          stroke={active ? "#b8892f" : "#a79fc0"}
          strokeWidth={active ? 2.5 : 1.2}
        />
      </svg>
      <span className="font-display font-bold tracking-wide">
        {name}
        {detail && <span className="ml-1.5 font-sans text-sm font-normal tracking-normal text-muted">{detail}</span>}
      </span>

      <div className="flex items-center gap-1.5">
        {groups.map((g, i) => (
          <span key={i} className="flex">
            {g.map((p, j) => (
              // eslint-disable-next-line @next/next/no-img-element -- tiny static SVG icons; next/image adds nothing here
              <img
                key={j}
                src={pieceUrl(`${victimColor}${p.toUpperCase()}`)}
                alt={p}
                draggable={false}
                className={`size-6 ${j > 0 ? "-ml-3" : ""}`}
              />
            ))}
          </span>
        ))}
        {lead > 0 && <span className="ml-1 text-sm font-medium text-muted">+{lead}</span>}
      </div>

      {thinking && <span className="ml-auto animate-pulse text-sm text-muted">thinking…</span>}
      {active && !thinking && (
        <span className="ml-auto rounded-full bg-gilt/15 px-2 py-0.5 text-xs font-semibold text-gilt">to move</span>
      )}
    </div>
  );
}
