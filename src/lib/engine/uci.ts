/**
 * uci.ts — understands what Stockfish says.
 *
 * WHAT IS UCI?
 * The "Universal Chess Interface": a plain-text protocol almost every chess
 * engine speaks. We send lines like `position fen …` and `go depth 16`; the
 * engine replies with lines like:
 *   info depth 12 multipv 1 score cp 22 nodes 117147 … pv d2d4 e5d4 f3d4
 *   bestmove d2d4 ponder e5d4
 * This file turns those lines into typed objects, and converts scores into
 * things the UI needs (a bar percentage, "+0.22", "M3").
 *
 * WHY A SEPARATE, PURE FILE
 * Text parsing is where silly bugs hide (a sign flipped, a mate score read
 * as centipawns). Keeping it free of React and Web Workers means
 * uci.test.ts can check it with real engine output in milliseconds.
 *
 * KEY FACT: scores are from the SIDE TO MOVE's point of view.
 * "cp 50" with Black to move means BLACK is half a pawn better. The UI wants
 * one fixed point of view (White's), so we flip the sign when Black is to move.
 */

/** "cp" = centipawns (100 = one pawn). "mate" = moves until mate (negative = getting mated). */
export type Score = { type: "cp"; value: number } | { type: "mate"; value: number };

export type InfoLine = {
  depth: number; // how many moves ahead the engine has looked
  multipv: number; // 1 = best line, 2 = second best, … (when asking for several)
  score: Score; // from the side to move's point of view
  pv: string[]; // "principal variation": the expected continuation, in UCI moves
};

/** Parse an `info … score … pv …` line. Returns null for other info lines. */
export function parseInfo(line: string): InfoLine | null {
  if (!line.startsWith("info ")) return null;
  const t = line.split(" ");
  const at = (key: string) => t.indexOf(key);

  const s = at("score");
  const p = at("pv");
  if (s === -1 || p === -1) return null; // e.g. "info string …" or "info currmove …"
  // Partial scores ("lowerbound"/"upperbound") are guesses mid-search; skip them.
  if (t[s + 3] === "lowerbound" || t[s + 3] === "upperbound") return null;

  const kind = t[s + 1];
  const value = Number(t[s + 2]);
  if ((kind !== "cp" && kind !== "mate") || Number.isNaN(value)) return null;

  const d = at("depth");
  const m = at("multipv");
  return {
    depth: d === -1 ? 0 : Number(t[d + 1]),
    multipv: m === -1 ? 1 : Number(t[m + 1]),
    score: { type: kind, value },
    pv: t.slice(p + 1),
  };
}

/** Parse `bestmove e2e4 …` → "e2e4". `bestmove (none)` (game over) → null. */
export function parseBestMove(line: string): string | null {
  const match = /^bestmove (\S+)/.exec(line);
  return match && match[1] !== "(none)" ? match[1] : null;
}

/** "e7e8q" → { from: "e7", to: "e8", promotion: "q" }. */
export function uciToMove(uci: string): { from: string; to: string; promotion?: string } {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] };
}

/** Flip a side-to-move score so it's always from White's point of view. */
export function toWhitePov(score: Score, sideToMove: "w" | "b"): Score {
  return sideToMove === "w" ? score : { ...score, value: -score.value };
}

/**
 * How full the eval bar's WHITE part should be: 0–100 (50 = equal).
 * A straight line would be useless: +1 and +10 pawns would look nothing
 * alike, yet +10 vs +20 doesn't matter (both are completely winning). So we
 * use the S-shaped "winning chances" curve Lichess publishes, which turns a
 * centipawn score into roughly "how likely is White to win from here".
 */
export function whiteBarPercent(whiteScore: Score): number {
  if (whiteScore.type === "mate") {
    // "mate 0" (already mated) has no sign, so it can't say who won; when the
    // game is over the bar shows the result instead (see EvalBar).
    return whiteScore.value > 0 ? 100 : whiteScore.value < 0 ? 0 : 50;
  }
  return cpToWinPercent(whiteScore.value);
}

/**
 * Lichess's "winning chances" curve: centipawns → 0–100 (50 = equal).
 * 0 → 50, +100 → ~59, +300 → ~75, +1000 → ~95. Shared by the eval bar and
 * the move classifier (lib/chess/classify.ts).
 */
export function cpToWinPercent(cp: number): number {
  const chances = 2 / (1 + Math.exp(-0.00368208 * cp)) - 1; // −1 … +1
  return 50 + 50 * chances;
}

/** Text for the bar: "+0.22", "−1.50", "M3" (White mates), "−M2" (Black mates). */
export function formatScore(whiteScore: Score): string {
  if (whiteScore.type === "mate") return `${whiteScore.value < 0 ? "−" : ""}M${Math.abs(whiteScore.value)}`;
  const pawns = (whiteScore.value / 100).toFixed(2);
  return whiteScore.value > 0 ? `+${pawns}` : whiteScore.value < 0 ? `−${pawns.slice(1)}` : "0.00";
}
