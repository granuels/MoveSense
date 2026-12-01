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
import { Chess, type Move } from "chess.js";
import { getGameStatus, type GameStatus } from "@/lib/chess/gameStatus";

export type GameSnapshot = {
  fen: string; // the position, as a FEN string
  status: GameStatus; // playing / checkmate / draw
  history: string[]; // ["e4", "e5", "Nf3", ...] in standard notation
  pgn: string; // the whole game in PGN format (used later for export/analysis)
};

function takeSnapshot(chess: Chess): GameSnapshot {
  return {
    fen: chess.fen(),
    status: getGameStatus(chess),
    history: chess.history(),
    pgn: chess.pgn(),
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
    (from: string, to: string): Move | null => {
      try {
        // promotion: "q" — for now pawns reaching the last rank always become a
        // queen (a piece-picker is a later polish item). Ignored for normal moves.
        const move = chess.move({ from, to, promotion: "q" });
        refresh();
        return move;
      } catch {
        return null;
      }
    },
    [chess, refresh],
  );

  const undo = useCallback(() => {
    chess.undo();
    refresh();
  }, [chess, refresh]);

  const reset = useCallback(() => {
    chess.reset();
    refresh();
  }, [chess, refresh]);

  return { ...snapshot, makeMove, undo, reset };
}
