/**
 * AdvantageGraph.tsx — "who was winning" across the whole game, one point
 * per position, drawn like the eval bar turned on its side:
 *
 *   light area (bottom) = White's winning chances, dark area (top) = Black's,
 *   dashed gold line = equal (50%).
 *
 * A move that throws the game away shows up as a cliff. Turning points get
 * a dot in their grade colour (?? red, ? orange).
 *
 * INTERACTION
 *   - hover: a vertical hairline snaps to the nearest move, with a tooltip
 *     ("12. Nf3??  White 34%"),
 *   - click: jump the board to that move,
 *   - the move you're looking at has a purple line.
 * The tooltip only adds detail: every value is reachable from the move list.
 *
 * HOW IT'S DRAWN: an SVG whose coordinates are percentages (viewBox
 * 0..100 × 0..100, stretched to the box with preserveAspectRatio="none"),
 * so it fills any width. Dots, labels and the tooltip are HTML on top,
 * because stretched SVG circles would turn into ovals.
 */
"use client";

import { useState } from "react";
import type { TurningPoint } from "@/lib/chess/gameSummary";
import { Card } from "./Card";

type Props = {
  chances: (number | null)[]; // White's winning chances per position (0–100), null = not analysed yet
  history: string[]; // SAN per move (position i+1 comes after history[i])
  turningPoints: TurningPoint[];
  ply: number; // the position on the board (0 = start)
  onSelect: (ply: number) => void;
};

const DOT = { blunder: "bg-signal", mistake: "bg-[#c2622d]" } as const;

export function AdvantageGraph({ chances, history, turningPoints, ply, onSelect }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const last = chances.length - 1;
  const x = (i: number) => (last > 0 ? (i / last) * 100 : 0);
  const y = (v: number) => 100 - v; // SVG y grows downward: v% for White → the light area is v% tall

  // Fill gaps (positions still being analysed) with the last known value.
  const values: number[] = [];
  for (const v of chances) values.push(v ?? values.at(-1) ?? 50);
  const line = values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(" ");
  const area = `${line} L100,100 L0,100 Z`;

  const nearest = (clientX: number, box: DOMRect) => Math.round(((clientX - box.left) / box.width) * last);
  const label = (i: number) => {
    if (i === 0) return "Start";
    const n = Math.ceil(i / 2);
    return `${n}.${i % 2 === 0 ? ".." : ""} ${history[i - 1]}`;
  };
  const shown = hover ?? null;

  return (
    <Card title="Who Was Winning">
      <div className="px-4 pt-1 pb-3">
        <div
          className="relative h-20 cursor-pointer touch-none overflow-hidden rounded-md bg-[#2d2547] ring-1 ring-gilt/50"
          onPointerMove={(e) => setHover(nearest(e.clientX, e.currentTarget.getBoundingClientRect()))}
          onPointerLeave={() => setHover(null)}
          onClick={(e) => onSelect(nearest(e.clientX, e.currentTarget.getBoundingClientRect()))}
          role="img"
          aria-label="White's winning chances over the game. Click to jump to a move."
        >
          {last > 0 && (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
              <path d={area} fill="#fcfaf5" />
              <line x1="0" x2="100" y1="50" y2="50" stroke="#b8892f" strokeWidth="1" strokeDasharray="2 2" vectorEffect="non-scaling-stroke" opacity="0.8" />
              <line x1={x(ply)} x2={x(ply)} y1="0" y2="100" stroke="#5a3fc8" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              {shown !== null && (
                <line x1={x(shown)} x2={x(shown)} y1="0" y2="100" stroke="#271f3d" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.5" />
              )}
            </svg>
          )}
          {turningPoints.map((t) => {
            const i = t.index + 1; // the position right after the move
            return (
              <span
                key={t.index}
                className={`pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[#fcfaf5] ${DOT[t.label === "blunder" ? "blunder" : "mistake"]}`}
                style={{ left: `${x(i)}%`, top: `${y(values[i] ?? 50)}%` }}
              />
            );
          })}
          {shown !== null && (
            <span
              className="pointer-events-none absolute top-1 z-10 rounded bg-card px-1.5 py-0.5 text-[11px] whitespace-nowrap text-ink shadow"
              style={x(shown) > 60 ? { right: `${100 - x(shown)}%`, marginRight: 6 } : { left: `${x(shown)}%`, marginLeft: 6 }}
            >
              <b className="tabular-nums">{chances[shown] === null ? "…" : `White ${Math.round(chances[shown] ?? 50)}%`}</b>
              <span className="text-muted"> · {label(shown)}</span>
            </span>
          )}
        </div>
        <div className="mt-1 flex justify-between text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
          <span>Start</span>
          <span>Move {Math.ceil(last / 2)}</span>
        </div>
      </div>
    </Card>
  );
}
