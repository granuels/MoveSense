/**
 * gameStatus.ts — turns a chess.js game into a simple, plain description
 * of "what is the situation right now?"
 *
 * WHY THIS FILE EXISTS
 * chess.js has many separate yes/no questions (isCheckmate, isStalemate,
 * isThreefoldRepetition, ...). The UI doesn't want to ask 7 questions — it wants
 * ONE answer it can display. So we collapse them into a single `GameStatus` object.
 *
 * WHY IT'S A "PURE FUNCTION"
 * It only reads its input and returns a value — no React, no network, no screen.
 * That makes it trivial to unit-test (see gameStatus.test.ts) and reuse later
 * (e.g. the AI coach and the game importer will need the same information).
 */
import type { Chess } from "chess.js";

export type GameStatus =
  | { kind: "playing"; turn: "w" | "b"; inCheck: boolean }
  | { kind: "checkmate"; winner: "w" | "b" }
  | { kind: "draw"; reason: DrawReason };

export type DrawReason =
  | "stalemate"
  | "threefold repetition"
  | "insufficient material"
  | "fifty-move rule";

export function getGameStatus(chess: Chess): GameStatus {
  const turn = chess.turn(); // whose move it is: "w" or "b"

  if (chess.isCheckmate()) {
    // The side to move has been mated, so the OTHER side won.
    return { kind: "checkmate", winner: turn === "w" ? "b" : "w" };
  }
  // Order matters a little: we check the most specific draw reasons first.
  if (chess.isStalemate()) return { kind: "draw", reason: "stalemate" };
  if (chess.isThreefoldRepetition()) return { kind: "draw", reason: "threefold repetition" };
  if (chess.isInsufficientMaterial()) return { kind: "draw", reason: "insufficient material" };
  if (chess.isDrawByFiftyMoves()) return { kind: "draw", reason: "fifty-move rule" };

  return { kind: "playing", turn, inCheck: chess.inCheck() };
}

/** Human-readable sentence for the status bar. */
export function describeStatus(status: GameStatus): string {
  const name = (c: "w" | "b") => (c === "w" ? "White" : "Black");
  switch (status.kind) {
    case "checkmate":
      return `Checkmate — ${name(status.winner)} wins`;
    case "draw":
      return `Draw by ${status.reason}`;
    case "playing":
      return `${name(status.turn)} to move${status.inCheck ? " (in check!)" : ""}`;
  }
}
