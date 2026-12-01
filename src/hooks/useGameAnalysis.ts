/**
 * useGameAnalysis.ts — connects the PositionAnalyzer to React.
 * (Replaces Phase 2's useAnalysis, which only looked at the current position.)
 *
 * WHAT IT DOES
 * Gives the analyzer the game's positions (newest first) every time a move
 * is made or undone, and keeps the analyzer's results in React state so the
 * screen updates as Stockfish reports. From those results it derives:
 *   - evaluations: every analysed position (move grading uses these),
 *   - score: for the eval bar, the newest position that has any evaluation
 *     (right after a move the new position has none yet, and showing the
 *     previous one beats the bar jumping back to "equal"),
 *   - bestMove: Stockfish's top move in the CURRENT position (the arrow).
 *
 * OPTIONS (used by the review page)
 *   go    – search time per position (REVIEW_GO is quicker than the default).
 *   focus – a position to analyse FIRST (the one you're looking at); the
 *           rest follow in game order, so the review fills in from move 1.
 *
 * WHY ITS OWN ENGINE (unchanged from Phase 2)
 * The opponent's engine is weakened at low ratings; analysis must be full
 * strength. Two workers also let both think at the same time.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PositionAnalyzer, type Evaluation } from "@/lib/engine/PositionAnalyzer";
import { toWhitePov } from "@/lib/engine/uci";
import { useEngine } from "./useEngine";

type Options = { go?: string; focus?: string };

/** `positions`: every position of the game, starting position first, current last. */
export function useGameAnalysis(positions: string[], { go, focus }: Options = {}) {
  const engineRef = useEngine();
  const analyzerRef = useRef<PositionAnalyzer | null>(null);
  const [evaluations, setEvaluations] = useState<ReadonlyMap<string, Evaluation>>(() => new Map());

  // Create the analyzer once the engine exists (useEngine's effect runs first).
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const analyzer = new PositionAnalyzer(engine, setEvaluations, go);
    analyzerRef.current = analyzer;
    return () => {
      analyzer.dispose();
      analyzerRef.current = null;
    };
  }, [engineRef, go]);

  // New move / undo / new game → new to-do list: newest position first
  // while playing; with a focus, that position first, then game order.
  useEffect(() => {
    analyzerRef.current?.want(focus ? [focus, ...positions] : [...positions].reverse());
  }, [positions, focus]);

  // On-demand check of any position (used by the chat's "what if" moves).
  const evaluate = useCallback((fen: string): Promise<Evaluation> => {
    const analyzer = analyzerRef.current;
    return analyzer ? analyzer.evaluate(fen) : Promise.reject(new Error("The analysis engine isn't ready yet."));
  }, []);

  const current = positions[positions.length - 1];
  const latestFen = positions.findLast((fen) => evaluations.has(fen));
  const latest = latestFen ? evaluations.get(latestFen) : undefined;

  return {
    evaluate,
    evaluations,
    score: latestFen && latest ? toWhitePov(latest.score, sideToMove(latestFen)) : null, // White's view
    bestMove: evaluations.get(current)?.bestMove ?? null,
  };
}

/** FEN field 2 says whose turn it is. */
const sideToMove = (fen: string) => fen.split(" ")[1] as "w" | "b";
