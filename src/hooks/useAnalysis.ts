/**
 * useAnalysis.ts — "how good is this position, and what's the best move?"
 * Feeds the eval bar and the best-move arrow.
 *
 * HOW IT WORKS
 * Whenever the position (fen) changes, it stops any old analysis and asks its
 * own full-strength Stockfish to analyse the new one to depth 18. Stockfish
 * reports deeper and deeper results while it thinks (depth 1, 2, 3, …), and
 * each one updates the bar, so the bar moves almost instantly and then
 * settles as the engine looks further ahead.
 *
 * WHY ITS OWN ENGINE
 * The opponent's engine is deliberately weakened for low ratings; reusing it
 * would make the eval bar weak too. A separate engine also lets the bar
 * update while the opponent is thinking.
 *
 * STALE RESULTS
 * The effect's cleanup sets `cancelled = true` when the position changes, so
 * a slow reply about an OLD position can never overwrite the new one.
 * Results are stored with the fen they belong to: the score is kept until a
 * new one arrives (so the bar glides instead of flickering back to 50%), but
 * the arrow is only shown if it belongs to the CURRENT position.
 */
"use client";

import { useEffect, useState } from "react";
import { toWhitePov, type Score } from "@/lib/engine/uci";
import { useEngine } from "./useEngine";

type Analysis = { fen: string; score: Score; depth: number; bestMove: string | undefined };

export function useAnalysis(fen: string, sideToMove: "w" | "b", enabled: boolean) {
  const engineRef = useEngine();
  const [analysis, setAnalysis] = useState<Analysis | null>(null);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !enabled) return;
    let cancelled = false;
    engine.stop(); // cut short the analysis of the previous position
    engine.search({
      fen,
      go: "go depth 18",
      options: { MultiPV: 1 },
      isStale: () => cancelled,
      onInfo: (info) => {
        if (cancelled || info.multipv !== 1) return;
        setAnalysis({ fen, score: toWhitePov(info.score, sideToMove), depth: info.depth, bestMove: info.pv[0] });
      },
    });
    return () => {
      cancelled = true;
      engine.stop();
    };
  }, [engineRef, fen, sideToMove, enabled]);

  return {
    score: analysis?.score ?? null, // White's point of view
    depth: analysis?.depth ?? 0,
    bestMove: analysis?.fen === fen ? analysis.bestMove : undefined,
  };
}
