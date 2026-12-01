/**
 * sources.ts — understands what Lichess and Chess.com send back, and turns
 * both into ONE shape (GameSummary) so the rest of the app doesn't care
 * where a game came from.
 *
 * THE TWO PUBLIC APIs (free, no login, no API key)
 *   Lichess:   GET lichess.org/api/games/user/<name>?max=10&pgnInJson=true
 *              → "NDJSON": one JSON object per line, one line per game.
 *   Chess.com: GET api.chess.com/pub/player/<name>/games/archives
 *              → a list of monthly archive URLs; GET the newest one(s)
 *              → { games: [ … ] }, oldest first.
 * The fetching happens in app/api/import/route.ts (on our server); this file
 * only PARSES, so it can be tested with saved examples.
 *
 * WHY ZOD HERE TOO: these responses come from someone else's server. If a
 * field is missing or renamed, we skip that game instead of crashing.
 *
 * Pure. Tested in sources.test.ts.
 */
import { z } from "zod";
import type { GameResult } from "./pgn";

export type Source = "lichess" | "chesscom";

export type GameSummary = {
  id: string;
  source: Source;
  white: { name: string; rating: number | null };
  black: { name: string; rating: number | null };
  result: GameResult;
  speed: string | null; // "blitz", "rapid", …
  playedAt: number; // ms since 1970 (for sorting and showing a date)
  url: string | null;
  pgn: string;
};

export const MAX_GAMES = 10;

/** Usernames on both sites: letters, digits, _ and -, 2–30 characters. */
export const UsernameSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{2,30}$/, "Usernames are 2–30 letters, digits, _ or -.");

// ---- Lichess ----
const LichessPlayer = z.object({
  user: z.object({ name: z.string() }).optional(),
  aiLevel: z.number().optional(), // games against the Lichess computer have no user
  rating: z.number().optional(),
});
const LichessGame = z.object({
  id: z.string(),
  variant: z.string(),
  speed: z.string().optional(),
  createdAt: z.number(),
  winner: z.enum(["white", "black"]).optional(),
  status: z.string(),
  players: z.object({ white: LichessPlayer, black: LichessPlayer }),
  pgn: z.string(),
});

const lichessName = (p: z.infer<typeof LichessPlayer>) => p.user?.name ?? (p.aiLevel ? `Lichess AI level ${p.aiLevel}` : "Anonymous");

/** One JSON object per line → standard-chess games only. */
export function parseLichessGames(ndjson: string): GameSummary[] {
  const games: GameSummary[] = [];
  for (const line of ndjson.split("\n")) {
    if (!line.trim()) continue;
    let raw: unknown;
    try {
      raw = JSON.parse(line);
    } catch {
      continue;
    }
    const parsed = LichessGame.safeParse(raw);
    if (!parsed.success || parsed.data.variant !== "standard") continue;
    const g = parsed.data;
    // Lichess: a game with no winner is a draw, unless it's still going or was aborted.
    const unfinished = ["started", "created", "aborted", "noStart"].includes(g.status);
    games.push({
      id: g.id,
      source: "lichess",
      white: { name: lichessName(g.players.white), rating: g.players.white.rating ?? null },
      black: { name: lichessName(g.players.black), rating: g.players.black.rating ?? null },
      result: g.winner === "white" ? "1-0" : g.winner === "black" ? "0-1" : unfinished ? "*" : "1/2-1/2",
      speed: g.speed ?? null,
      playedAt: g.createdAt,
      url: `https://lichess.org/${g.id}`,
      pgn: g.pgn,
    });
  }
  return games.slice(0, MAX_GAMES);
}

// ---- Chess.com ----
const ChessComPlayer = z.object({ username: z.string(), rating: z.number().optional(), result: z.string() });
const ChessComGame = z.object({
  url: z.string(),
  pgn: z.string().optional(), // missing for some unfinished/odd games
  end_time: z.number(),
  rules: z.string(),
  time_class: z.string().optional(),
  white: ChessComPlayer,
  black: ChessComPlayer,
});
export const ChessComArchives = z.object({ archives: z.array(z.string()) });

/** Chess.com draw results (everything else is a win for one side). */
const DRAWS = new Set(["agreed", "repetition", "stalemate", "insufficient", "50move", "timevsinsufficient"]);

/** `{ games: [...] }` from one or more monthly archives → newest first, standard chess only. */
export function parseChessComGames(archives: unknown[]): GameSummary[] {
  const games: GameSummary[] = [];
  for (const archive of archives) {
    const list = z.object({ games: z.array(z.unknown()) }).safeParse(archive);
    if (!list.success) continue;
    for (const raw of list.data.games) {
      const parsed = ChessComGame.safeParse(raw);
      if (!parsed.success || parsed.data.rules !== "chess" || !parsed.data.pgn) continue;
      const g = parsed.data;
      const result: GameResult =
        g.white.result === "win" ? "1-0" : g.black.result === "win" ? "0-1" : DRAWS.has(g.white.result) ? "1/2-1/2" : "*";
      games.push({
        id: g.url.split("/").pop() ?? g.url,
        source: "chesscom",
        white: { name: g.white.username, rating: g.white.rating ?? null },
        black: { name: g.black.username, rating: g.black.rating ?? null },
        result,
        speed: g.time_class ?? null,
        playedAt: g.end_time * 1000,
        url: g.url,
        pgn: g.pgn ?? "",
      });
    }
  }
  return games.sort((a, b) => b.playedAt - a.playedAt).slice(0, MAX_GAMES);
}
