/**
 * /api/import — fetches a player's recent games from Lichess or Chess.com.
 *
 *   GET /api/import?source=lichess&user=thibault
 *   GET /api/import?source=chesscom&user=hikaru
 *   → { games: GameSummary[] }   (newest first, at most 10)
 *   → { error: "…" } with 400 / 404 / 429 / 502 when something's wrong
 *
 * WHY GO THROUGH OUR SERVER (both sites would also answer the browser):
 *   - one tidy format for the page, whichever site the game came from
 *     (parsing lives in lib/import/sources.ts),
 *   - the username is checked before it's put into a URL,
 *   - friendly errors ("no such player") instead of raw HTTP codes,
 *   - a per-visitor rate limit (guard.server.ts), so nobody can use us to
 *     flood Lichess or Chess.com.
 * No API key is needed: both are free public APIs. We identify ourselves
 * with a plain User-Agent, as both sites ask API users to do.
 */
import type { NextRequest } from "next/server";
import { guard } from "@/lib/server/guard.server";
import { ChessComArchives, parseChessComGames, parseLichessGames, UsernameSchema, type Source } from "@/lib/import/sources";

const HEADERS = { "User-Agent": "MoveSense/0.1 (chess coach)" };
const TIMEOUT_MS = 10_000;
const SITE: Record<Source, string> = { lichess: "Lichess", chesscom: "Chess.com" };

class ImportError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function GET(request: NextRequest) {
  const { response } = await guard(request, "import");
  if (response) return response;
  const params = request.nextUrl.searchParams;
  const source = params.get("source");
  if (source !== "lichess" && source !== "chesscom") return Response.json({ error: "Unknown site." }, { status: 400 });
  const user = UsernameSchema.safeParse(params.get("user") ?? "");
  if (!user.success) return Response.json({ error: user.error.issues[0]?.message ?? "Invalid username." }, { status: 400 });

  try {
    const games = source === "lichess" ? await fromLichess(user.data) : await fromChessCom(user.data);
    return Response.json({ games });
  } catch (error) {
    if (error instanceof ImportError) return Response.json({ error: error.message }, { status: error.status });
    return Response.json({ error: `Couldn't reach ${SITE[source]} right now. Try again in a moment.` }, { status: 502 });
  }
}

/** fetch with a timeout and our User-Agent; turns HTTP errors into friendly ones. */
async function get(url: string, source: Source, user: string, accept = "application/json"): Promise<Response> {
  const response = await fetch(url, { headers: { ...HEADERS, Accept: accept }, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  if (response.status === 404) throw new ImportError(`No ${SITE[source]} player called "${user}".`, 404);
  if (response.status === 429) throw new ImportError(`${SITE[source]} says we're asking too often. Wait a minute and try again.`, 429);
  if (!response.ok) throw new ImportError(`${SITE[source]} didn't answer properly (error ${response.status}).`, 502);
  return response;
}

async function fromLichess(user: string) {
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=15&pgnInJson=true&opening=true&clocks=false&evals=false`;
  const response = await get(url, "lichess", user, "application/x-ndjson");
  return parseLichessGames(await response.text());
}

async function fromChessCom(user: string) {
  const name = encodeURIComponent(user.toLowerCase()); // Chess.com URLs use lowercase names
  const list = ChessComArchives.safeParse(await (await get(`https://api.chess.com/pub/player/${name}/games/archives`, "chesscom", user)).json());
  if (!list.success) throw new ImportError("Chess.com sent something unexpected.", 502);
  // The newest two months, so early in a month there are still enough games.
  const months = list.data.archives.slice(-2).filter((u) => u.startsWith("https://api.chess.com/"));
  const archives = await Promise.all(months.map(async (u) => (await get(u, "chesscom", user)).json()));
  return parseChessComGames(archives);
}
