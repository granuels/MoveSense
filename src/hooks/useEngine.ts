/**
 * useEngine.ts — gives a component its own Stockfish engine for as long as
 * the component is on screen.
 *
 * WHY useEffect AND NOT useState(() => new StockfishEngine())
 * Next.js also renders pages on the SERVER first (to send ready-made HTML),
 * and servers have no Web Workers. Code inside useEffect only ever runs in
 * the browser, after the page appears, so that's where the worker is created.
 * The cleanup function terminates it when the component goes away.
 *
 * WHY A REF
 * A ref is a box that keeps a value between renders WITHOUT causing a
 * redraw when it changes. The engine is a tool we call, not something we
 * display, so it doesn't belong in state.
 */
"use client";

import { useEffect, useRef } from "react";
import { StockfishEngine } from "@/lib/engine/StockfishEngine";

export function useEngine() {
  const engineRef = useRef<StockfishEngine | null>(null);
  useEffect(() => {
    const engine = new StockfishEngine();
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);
  return engineRef;
}
