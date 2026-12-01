// Tests for turning Lichess / Chess.com responses into GameSummary lists.
// The examples are trimmed copies of real API responses.
import { describe, expect, it } from "vitest";
import { MAX_GAMES, parseChessComGames, parseLichessGames, UsernameSchema } from "./sources";

const lichessLine = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    id: "FNe0bkfo",
    rated: true,
    variant: "standard",
    speed: "blitz",
    createdAt: 1796064171905,
    status: "resign",
    players: {
      white: { user: { name: "genn2812-l", id: "genn2812-l" }, rating: 1802 },
      black: { user: { name: "thibault", id: "thibault" }, rating: 1742 },
    },
    winner: "black",
    pgn: '[White "genn2812-l"]\n\n1. d4 c5 0-1',
    ...over,
  });

describe("parseLichessGames", () => {
  it("reads players, result, speed and the link", () => {
    const [g] = parseLichessGames(lichessLine() + "\n");
    expect(g).toMatchObject({
      id: "FNe0bkfo",
      source: "lichess",
      white: { name: "genn2812-l", rating: 1802 },
      black: { name: "thibault", rating: 1742 },
      result: "0-1",
      speed: "blitz",
      url: "https://lichess.org/FNe0bkfo",
    });
    expect(g.pgn).toContain("1. d4 c5");
  });

  it("handles draws, unfinished games, the Lichess AI, other variants and junk lines", () => {
    const text = [
      lichessLine({ id: "draw", winner: undefined, status: "draw" }),
      lichessLine({ id: "live", winner: undefined, status: "started" }),
      lichessLine({ id: "ai", players: { white: { aiLevel: 3 }, black: { user: { name: "thibault" }, rating: 1700 } } }),
      lichessLine({ id: "960", variant: "chess960" }),
      "not json",
      "",
    ].join("\n");
    const games = parseLichessGames(text);
    expect(games.map((g) => g.id)).toEqual(["draw", "live", "ai"]);
    expect(games[0].result).toBe("1/2-1/2");
    expect(games[1].result).toBe("*");
    expect(games[2].white).toEqual({ name: "Lichess AI level 3", rating: null });
  });
});

const chessComGame = (over: Record<string, unknown> = {}) => ({
  url: "https://www.chess.com/game/live/188463846084",
  pgn: '[White "Hikaru"]\n\n1. c4 g6 1-0',
  end_time: 1796141297,
  rules: "chess",
  time_class: "blitz",
  white: { rating: 3440, result: "win", username: "Hikaru" },
  black: { rating: 2730, result: "resigned", username: "petrgnojek" },
  ...over,
});

describe("parseChessComGames", () => {
  it("reads games newest first, across monthly archives", () => {
    const older = { games: [chessComGame({ url: "https://www.chess.com/game/live/1", end_time: 100 })] };
    const newer = { games: [chessComGame()] };
    const games = parseChessComGames([older, newer]);
    expect(games.map((g) => g.id)).toEqual(["188463846084", "1"]);
    expect(games[0]).toMatchObject({
      source: "chesscom",
      white: { name: "Hikaru", rating: 3440 },
      result: "1-0",
      speed: "blitz",
      playedAt: 1796141297000,
    });
  });

  it("knows draws and black wins, skips variants and games without a PGN", () => {
    const games = parseChessComGames([
      {
        games: [
          chessComGame({ url: "x/draw", end_time: 5, white: { username: "a", result: "repetition" }, black: { username: "b", result: "repetition" } }),
          chessComGame({ url: "x/black", end_time: 4, white: { username: "a", result: "checkmated" }, black: { username: "b", result: "win" } }),
          chessComGame({ url: "x/960", end_time: 3, rules: "chess960" }),
          chessComGame({ url: "x/nopgn", end_time: 2, pgn: undefined }),
          { broken: true },
        ],
      },
    ]);
    expect(games.map((g) => [g.id, g.result])).toEqual([
      ["draw", "1/2-1/2"],
      ["black", "0-1"],
    ]);
  });

  it(`keeps at most ${MAX_GAMES} games`, () => {
    const many = Array.from({ length: 15 }, (_, i) => chessComGame({ url: `x/${i}`, end_time: i }));
    expect(parseChessComGames([{ games: many }])).toHaveLength(MAX_GAMES);
  });
});

describe("UsernameSchema", () => {
  it("accepts real usernames and rejects anything that could change the URL", () => {
    expect(UsernameSchema.safeParse(" Hikaru ").data).toBe("Hikaru");
    expect(UsernameSchema.safeParse("genn2812-l").success).toBe(true);
    for (const bad of ["a", "../etc", "name?x=1", "x".repeat(31), "has space"]) {
      expect(UsernameSchema.safeParse(bad).success).toBe(false);
    }
  });
});
