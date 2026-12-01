/**
 * useChessGame.ts — the "brain" of the board. A React custom hook.
 *
 * WHAT IS A HOOK?
 * A function starting with `use` that a component calls to get some state plus
 * functions to change it. Here: the current position + makeMove / undo / reset.
 *
 * THE KEY IDEA: "SEPARATE RULES FROM PICTURES"
 * - chess.js knows the RULES (what's legal, checkmate, etc.) but draws nothing.
 * - react-chessboard DRAWS pieces but knows no rules.
 * This hook sits between them: the board asks "can I move e2→e4?", the hook asks
 * chess.js, and only if it's legal does the position update and the board redraw.
 *
 * THE "SNAPSHOT" PATTERN
 * The chess.js object is mutable (move() changes it in place). React, however,
 * only redraws when it sees a NEW state value. So:
 *   1. keep ONE chess.js object for the whole game (the "engine room"),
 *   2. after every change, copy what the UI needs into a fresh plain object
 *      (a snapshot) and put THAT in state → React sees a new value → redraw.
 * The UI only ever reads the snapshot, never the live chess.js object, so the
 * screen can't show a half-updated game.
 */
"use client";

import { useCallback, useState } from "react";
import { Chess, type Move, type Square } from "chess.js";
import { getGameStatus, type GameStatus } from "@/lib/chess/gameStatus";
import { getMaterialSummary, type MaterialSummary } from "@/lib/chess/material";
import type { PlayedMove } from "@/lib/chess/review";

/** A square a piece can legally move to; `capture` = an enemy piece is taken there. */
export type MoveTarget = { to: string; capture: boolean };

export type GameSnapshot = {
  fen: string; // the position, as a FEN string
  status: GameStatus; // playing / checkmate / draw
  history: string[]; // ["e4", "e5", "Nf3", ...] in standard notation
  pgn: string; // the whole game in PGN format (used later for export/analysis)
  lastMove: { from: string; to: string } | null; // tinted on the board
  checkSquare: string | null; // the king's square if the side to move is in check
  material: MaterialSummary; // captured pieces + who's ahead
  moves: PlayedMove[]; // every move with the position before/after it (for move grading)
  positions: string[]; // every position: the start, then after each move (for analysis)
};

function takeSnapshot(chess: Chess): GameSnapshot {
  const verbose = chess.history({ verbose: true });
  const last = verbose.at(-1);
  // chess.js records the FEN before and after each move, which is exactly
  // what grading needs. `uci` = from + to (+ promotion piece), Stockfish's format.
  const moves: PlayedMove[] = verbose.map((m) => ({
    san: m.san,
    uci: m.from + m.to + (m.promotion ?? ""),
    color: m.color,
    before: m.before,
    after: m.after,
  }));
  // If the side to move is in check, find their king (it gets a red glow).
  const checkSquare = chess.inCheck()
    ? (chess.board().flat().find((p) => p?.type === "k" && p.color === chess.turn())?.square ?? null)
    : null;
  return {
    fen: chess.fen(),
    status: getGameStatus(chess),
    history: chess.history(),
    pgn: chess.pgn(),
    lastMove: last ? { from: last.from, to: last.to } : null,
    checkSquare,
    material: getMaterialSummary(chess),
    moves,
    positions: moves.length > 0 ? [moves[0].before, ...moves.map((m) => m.after)] : [chess.fen()],
  };
}

export function useChessGame() {
  // useState with an initializer function runs `new Chess()` only ONCE, and
  // because we never call a setter for it, this is the same object forever.
  const [chess] = useState(() => new Chess());
  const [snapshot, setSnapshot] = useState(() => takeSnapshot(chess));

  const refresh = useCallback(() => setSnapshot(takeSnapshot(chess)), [chess]);

  /**
   * Try a move. Returns the Move if legal, or null if illegal.
   * chess.js v1 THROWS an error on illegal moves, so we catch it and return null —
   * an illegal drag is normal user behaviour, not a crash.
   */
  const makeMove = useCallback(
    (from: string, to: string, promotion: string = "q"): Move | null => {
      try {
        // promotion: which piece a pawn becomes on the last rank. Humans always
        // get a queen for now (a piece-picker is a later polish item); the
        // engine passes its own choice (e.g. "n"). Ignored for normal moves.
        const move = chess.move({ from, to, promotion });
        refresh();
        return move;
      } catch {
        return null;
      }
    },
    [chess, refresh],
  );

  /**
   * Where can the piece on `square` legally go? (Powers the dots on the board.)
   * Asks chess.js; returns [] for an empty square or the opponent's piece,
   * because chess.js only lists moves for the side whose turn it is.
   */
  const getTargets = useCallback(
    (square: string): MoveTarget[] => {
      const moves = chess.moves({ square: square as Square, verbose: true });
      // A promoting pawn has 4 moves to the SAME square (=Q, =R, =B, =N);
      // the Map keeps one entry per destination so we draw one dot.
      const byTarget = new Map(moves.map((m) => [m.to, { to: m.to, capture: Boolean(m.captured) }]));
      return [...byTarget.values()];
    },
    // It reads the live chess.js object, so it always answers for the CURRENT
    // position; the board asks again each time a piece is selected.
    [chess],
  );

  /** Take back `plies` half-moves (2 = your move AND the bot's reply). */
  const undo = useCallback(
    (plies: number = 1) => {
      for (let i = 0; i < plies; i++) chess.undo();
      refresh();
    },
    [chess, refresh],
  );

  const reset = useCallback(() => {
    chess.reset();
    refresh();
  }, [chess, refresh]);

  return { ...snapshot, makeMove, getTargets, undo, reset };
}
