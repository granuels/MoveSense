/**
 * useBotOpponent.ts — the computer opponent.
 *
 * WHAT IT DOES
 * Whenever it's the bot's turn, it asks its own Stockfish for a move at the
 * chosen rating (see lib/engine/strength.ts for how ratings map to engine
 * settings), waits a moment so the reply doesn't feel instant and robotic,
 * then plays the move through the SAME makeMove the board uses. chess.js
 * still checks it like any other move.
 *
 * CANCELLING
 * If the position changes while the bot is thinking (you press Undo or New
 * game), the effect's cleanup marks the search cancelled and stops it, so a
 * late answer for an old position is thrown away instead of being played.
 *
 * "Is the bot thinking?" isn't stored anywhere: it's simply "is it the bot's
 * turn?". Derived values can't get out of sync.
 */
"use client";

import { useEffect } from "react";
import type { SearchRequest } from "@/lib/engine/StockfishEngine";
import { botSettingsFor, pickMove } from "@/lib/engine/strength";
import { uciToMove } from "@/lib/engine/uci";
import { useEngine } from "./useEngine";

const MIN_THINK_MS = 400; // feels more natural than an instant reply

type Options = {
  fen: string;
  botToMove: boolean;
  elo: number;
  makeMove: (from: string, to: string, promotion?: string) => unknown;
};

export function useBotOpponent({ fen, botToMove, elo, makeMove }: Options) {
  const engineRef = useEngine();

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !botToMove) return;
    let cancelled = false;
    const started = Date.now();
    const settings = botSettingsFor(elo);

    const request: Pick<SearchRequest, "go" | "options"> =
      settings.mode === "limit"
        ? // Stockfish's own calibrated limiter.
          { go: `go movetime ${settings.movetimeMs}`, options: { MultiPV: 1, UCI_LimitStrength: true, UCI_Elo: settings.elo } }
        : // Full strength, but report the top N moves so we can pick among them.
          { go: `go depth ${settings.depth}`, options: { MultiPV: settings.lines, UCI_LimitStrength: false } };

    engine.search({ fen, ...request, isStale: () => cancelled }).then(async (result) => {
      if (cancelled) return;
      let move = result.bestMove;
      if (settings.mode === "choose" && result.lines.length > 0) {
        // Each line's score is from the side to move = the bot's point of view.
        move = pickMove(
          result.lines.map((l) => ({ move: l.pv[0], score: l.score })),
          settings.temperatureCp,
        );
      }
      const remaining = MIN_THINK_MS - (Date.now() - started);
      if (remaining > 0) await new Promise((r) => setTimeout(r, remaining));
      if (cancelled || !move) return;
      const { from, to, promotion } = uciToMove(move);
      makeMove(from, to, promotion);
    });

    return () => {
      cancelled = true;
      engine.stop();
    };
  }, [engineRef, fen, botToMove, elo, makeMove]);

  return { thinking: botToMove };
}
