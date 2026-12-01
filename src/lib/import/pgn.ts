/**
 * pgn.ts — turns a PGN (the text format every chess site exports) into the
 * same move list our own games use, so the whole review pipeline (Stockfish
 * grading, turning points, the coach) works on imported games unchanged.
 *
 * WHAT A PGN LOOKS LIKE
 *   [White "Hikaru"]          ← "headers": who played, ratings, result, …
 *   [Black "petrgnojek"]
 *   [Result "1-0"]
 *   1. c4 {[%clk 0:04:53]} g6 2. d4 Bg7 …  1-0   ← the moves (+ comments)
 *
 * chess.js does the hard part (loadPgn replays every move and rejects
 * illegal ones). This file adds:
 *   - only the FIRST game is used if several are pasted,
 *   - size limits (a review of a 500-move game would take ages),
 *   - a friendly error instead of a crash on bad input,
 *   - `info`: the headers we use, tidied (names, ratings, opening, …).
 *
 * Pure (no React, no network). Tested in pgn.test.ts.
 */
import { Chess } from "chess.js";
import type { PlayedMove } from "@/lib/chess/review";
import { cleanLabel } from "@/lib/coach/safeText";

export const MAX_PGN_LENGTH = 100_000; // characters (a long game with clocks is ~10k)
export const MAX_PLIES = 400; // half-moves (200 full moves)

export type GameResult = "1-0" | "0-1" | "1/2-1/2" | "*";

export type GameInfo = {
  white: string;
  black: string;
  whiteElo: number | null;
  blackElo: number | null;
  result: GameResult;
  termination: string | null; // "Hikaru won by resignation", "Time forfeit", …
  opening: string | null; // "Sicilian Defense: Najdorf Variation"
  date: string | null; // "2026.12.01"
  site: string | null;
};

export type LoadedGame = {
  info: GameInfo;
  moves: PlayedMove[];
  positions: string[]; // start position, then the position after each move
  history: string[]; // SAN of each move
};

export type LoadResult = { ok: true; game: LoadedGame } | { ok: false; error: string };

/** Keep only the first game when several are pasted (each starts with headers). */
export function firstGame(text: string): string {
  const trimmed = text.trim();
  const games = trimmed.split(/\n\s*\n(?=\s*\[Event )/);
  return games[0] ?? trimmed;
}

export function loadPgn(text: string): LoadResult {
  if (text.length > MAX_PGN_LENGTH) return { ok: false, error: "That PGN is too long. Paste a single game." };
  const pgn = firstGame(text);
  if (!pgn) return { ok: false, error: "Paste a game in PGN format first." };

  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
  } catch {
    return { ok: false, error: "That doesn't look like a valid PGN (or it has an illegal move)." };
  }

  const verbose = chess.history({ verbose: true });
  if (verbose.length === 0) return { ok: false, error: "That game has no moves to review." };
  if (verbose.length > MAX_PLIES) return { ok: false, error: `That game is too long to review (over ${MAX_PLIES / 2} moves).` };

  const moves: PlayedMove[] = verbose.map((m) => ({
    san: m.san,
    uci: m.from + m.to + (m.promotion ?? ""),
    color: m.color,
    before: m.before,
    after: m.after,
  }));
  return {
    ok: true,
    game: {
      info: readInfo(chess.getHeaders()),
      moves,
      positions: [moves[0].before, ...moves.map((m) => m.after)],
      history: moves.map((m) => m.san),
    },
  };
}

/**
 * Tidy the headers we use. Missing or placeholder values ("?") become null.
 * Names, opening and ending are CLEANED (cleanLabel, safeText.ts): a PGN is
 * a text file anyone can write, and these strings later reach the coach.
 */
export function readInfo(h: Record<string, string>): GameInfo {
  const raw = (v: string | undefined) => (v && v !== "?" && v !== "-" ? v.trim() : null);
  const text = (v: string | undefined) => (raw(v) ? cleanLabel(v!, 120) || null : null); // for text the coach sees
  const elo = (v: string | undefined) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const result = (["1-0", "0-1", "1/2-1/2"] as const).find((r) => r === h.Result) ?? "*";
  return {
    white: text(h.White) ?? "White",
    black: text(h.Black) ?? "Black",
    whiteElo: elo(h.WhiteElo),
    blackElo: elo(h.BlackElo),
    result,
    termination: text(h.Termination),
    opening: text(h.Opening) ?? openingFromUrl(h.ECOUrl),
    date: raw(h.Date), // not sent to the coach
    site: raw(h.Site),
  };
}

/**
 * Chess.com has no Opening header, only a link:
 *   https://www.chess.com/openings/Modern-Defense-Averbakh-Variation-4...Nd7-5.Be2-e5
 * → "Modern Defense Averbakh Variation" (the move numbers at the end are dropped).
 */
export function openingFromUrl(url: string | undefined): string | null {
  const slug = url?.split("/openings/")[1];
  if (!slug) return null;
  const words = slug.split("-");
  const firstMove = words.findIndex((w) => /^\d/.test(w)); // "4...Nd7" starts the moves
  const name = (firstMove === -1 ? words : words.slice(0, firstMove)).join(" ").trim();
  return name || null;
}

/** Which side did `username` play? null if neither name matches. */
export function colorOf(info: GameInfo, username: string): "w" | "b" | null {
  const u = username.trim().toLowerCase();
  if (info.white.toLowerCase() === u) return "w";
  if (info.black.toLowerCase() === u) return "b";
  return null;
}
