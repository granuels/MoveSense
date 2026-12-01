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
 * WHY SAME-TYPE PIECES OVERLAP
 * Captured pieces are grouped by type (pawns, then knights, …) and each group
 * is drawn slightly stacked, so 6 pawns take little room and the groups are
 * easy to count at a glance.
 */
import type { PieceSymbol } from "chess.js";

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
      {/* Colour badge; the ring lights up when it's this player's turn. */}
      <span
        className={`size-7 shrink-0 rounded-sm transition ${color === "w" ? "bg-white" : "bg-[#111]"} ${
          active ? "ring-2 ring-accent ring-offset-2 ring-offset-paper" : "ring-1 ring-rule"
        }`}
      />
      <span className="font-semibold">
        {name}
        {detail && <span className="ml-1.5 text-sm font-normal text-muted">{detail}</span>}
      </span>

      <div className="flex items-center gap-1.5">
        {groups.map((g, i) => (
          <span key={i} className="flex">
            {g.map((p, j) => (
              // eslint-disable-next-line @next/next/no-img-element -- tiny static SVG icons; next/image adds nothing here
              <img
                key={j}
                src={`/pieces/staunty/${victimColor}${p.toUpperCase()}.svg`}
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
    </div>
  );
}
