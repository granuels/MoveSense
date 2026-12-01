/**
 * strength.ts — turns "play like a 900-rated player" into engine settings.
 *
 * THE PROBLEM
 * Stockfish has a built-in strength limiter (UCI_LimitStrength + UCI_Elo),
 * calibrated by the Stockfish team — but its lowest setting is 1320 Elo.
 * We want 600–2400, so beginners can actually win.
 *
 * THE APPROACH (two modes)
 * - 1320 and up → "limit" mode: use Stockfish's own calibrated limiter.
 * - Below 1320  → "choose" mode: ask Stockfish for its top few moves WITH
 *   scores (the "MultiPV" option), then WE pick one at random, favouring
 *   good moves but sometimes picking a worse one. The lower the rating, the
 *   more willing we are to pick a bad move.
 *   Why not just play random moves? Random moves look like nonsense. Picking
 *   among plausible candidates gives human-like mistakes: a 600 player still
 *   develops pieces, but hangs things and misses tactics.
 * Ratings below 1320 are our own approximation, not a calibrated scale.
 *
 * Pure functions (no engine, no React) → tested in strength.test.ts.
 * The randomness is passed in (`random`), so tests can make it predictable.
 */
import type { Score } from "./uci";

export const MIN_ELO = 600;
export const MAX_ELO = 2400;
export const STOCKFISH_MIN_ELO = 1320; // lowest value Stockfish's UCI_Elo accepts

export type BotSettings =
  | { mode: "limit"; elo: number; movetimeMs: number }
  | { mode: "choose"; lines: number; depth: number; temperatureCp: number };

export function botSettingsFor(elo: number): BotSettings {
  const clamped = Math.min(MAX_ELO, Math.max(MIN_ELO, Math.round(elo)));
  if (clamped >= STOCKFISH_MIN_ELO) return { mode: "limit", elo: clamped, movetimeMs: 700 };

  // "Temperature" = how many centipawns of loss the bot shrugs off.
  // 1300 → ~60 cp (small slips), 600 → ~400 cp (hangs whole pieces).
  const t = (STOCKFISH_MIN_ELO - clamped) / (STOCKFISH_MIN_ELO - MIN_ELO); // 0 at 1320 … 1 at 600
  return { mode: "choose", lines: 6, depth: 10, temperatureCp: Math.round(60 + t * 340) };
}

/** Score as a single number for comparing moves; mate is "worth" a lot. */
function scoreToCp(score: Score): number {
  if (score.type === "cp") return score.value;
  return score.value > 0 ? 100_000 - score.value : -100_000 - score.value;
}

export type Candidate = { move: string; score: Score }; // score from the BOT's point of view

/**
 * Pick a move from the engine's candidates ("choose" mode).
 * Each move's chance is weighted by exp(−loss / temperature), where loss is
 * how many centipawns worse it is than the best candidate. So the best move
 * is always the single most likely pick, a move 1 temperature worse is
 * ~2.7× less likely, and much worse moves are rare but possible.
 */
export function pickMove(candidates: Candidate[], temperatureCp: number, random: () => number = Math.random): string {
  if (candidates.length === 0) throw new Error("pickMove: no candidates");
  const cps = candidates.map((c) => scoreToCp(c.score));
  const best = Math.max(...cps);
  const weights = cps.map((cp) => Math.exp(-Math.min(best - cp, 5000) / temperatureCp));
  const total = weights.reduce((a, b) => a + b, 0);

  let r = random() * total;
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i];
    if (r < 0) return candidates[i].move;
  }
  return candidates[candidates.length - 1].move; // floating-point safety net
}
