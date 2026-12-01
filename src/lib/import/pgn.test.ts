// Tests for reading PGNs: headers, moves, limits and bad input.
import { describe, expect, it } from "vitest";
import { colorOf, firstGame, loadPgn, MAX_PLIES, openingFromUrl, readInfo } from "./pgn";

const CHESSCOM = `[Event "Live Chess"]
[Site "Chess.com"]
[Date "2026.12.01"]
[White "Hikaru"]
[Black "petrgnojek"]
[Result "1-0"]
[ECOUrl "https://www.chess.com/openings/Modern-Defense-Averbakh-Variation-4...Nd7-5.Be2-e5"]
[WhiteElo "3440"]
[BlackElo "2730"]
[Termination "Hikaru won by resignation"]

1. c4 {[%clk 0:04:53.6]} 1... g6 {[%clk 0:04:58.4]} 2. d4 {[%clk 0:04:50.7]} 2... Bg7 1-0`;

describe("loadPgn", () => {
  it("reads moves (ignoring clock comments) and headers", () => {
    const r = loadPgn(CHESSCOM);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.game.history).toEqual(["c4", "g6", "d4", "Bg7"]);
    expect(r.game.moves[0]).toMatchObject({ san: "c4", uci: "c2c4", color: "w" });
    expect(r.game.positions).toHaveLength(5); // start + 4 moves
    expect(r.game.positions[0]).toBe(r.game.moves[0].before);
    expect(r.game.info).toMatchObject({
      white: "Hikaru",
      black: "petrgnojek",
      whiteElo: 3440,
      result: "1-0",
      termination: "Hikaru won by resignation",
      opening: "Modern Defense Averbakh Variation",
    });
  });

  it("accepts bare moves with no headers", () => {
    const r = loadPgn("1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#");
    expect(r.ok && r.game.history.at(-1)).toBe("Qxf7#");
    expect(r.ok && r.game.info).toMatchObject({ white: "White", black: "Black", result: "*" });
  });

  it("only uses the first of several pasted games", () => {
    const two = `[Event "A"]\n\n1. e4 e5 *\n\n[Event "B"]\n\n1. d4 d5 *`;
    expect(firstGame(two)).toContain("1. e4");
    const r = loadPgn(two);
    expect(r.ok && r.game.history).toEqual(["e4", "e5"]);
  });

  it("rejects illegal moves, empty games and very long games with a friendly message", () => {
    expect(loadPgn("1. e4 e5 2. Ke3 Ke6 3. Qxe7")).toMatchObject({ ok: false });
    expect(loadPgn("   ")).toMatchObject({ ok: false });
    // Knights hopping back and forth: legal, but far too long.
    const hops = Array.from({ length: MAX_PLIES / 4 + 1 }, (_, i) => `${2 * i + 1}. Nf3 Nf6 ${2 * i + 2}. Ng1 Ng8`).join(" ");
    const r = loadPgn(hops);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/too long/);
  });
});

describe("headers", () => {
  it("turns placeholders into null and keeps Lichess's Opening header", () => {
    const info = readInfo({ White: "?", WhiteElo: "?", Result: "1/2-1/2", Opening: "Italian Game", Date: "????.??.??" });
    expect(info.white).toBe("White");
    expect(info.whiteElo).toBeNull();
    expect(info.result).toBe("1/2-1/2");
    expect(info.opening).toBe("Italian Game");
  });

  it("reads the opening name from a Chess.com link", () => {
    expect(openingFromUrl("https://www.chess.com/openings/Sicilian-Defense-Najdorf-Variation-6.Be3")).toBe("Sicilian Defense Najdorf Variation");
    expect(openingFromUrl("https://www.chess.com/openings/Kings-Pawn-Opening")).toBe("Kings Pawn Opening");
    expect(openingFromUrl(undefined)).toBeNull();
  });

  it("finds which side a username played, ignoring case", () => {
    const info = readInfo({ White: "Hikaru", Black: "petrgnojek" });
    expect(colorOf(info, "hikaru")).toBe("w");
    expect(colorOf(info, "PetrGnojek")).toBe("b");
    expect(colorOf(info, "someone")).toBeNull();
  });
});
