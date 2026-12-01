/**
 * EngineStatus.tsx — a red banner at the top of the page if Stockfish
 * failed to start (see lib/engine/engineHealth.ts). Shows nothing normally.
 *
 * useSyncExternalStore is React's way to read a value that lives OUTSIDE
 * React (here: the engineHealth store) and re-render when it changes. The
 * third argument is the value during server pre-rendering: no failure.
 */
"use client";

import { useSyncExternalStore } from "react";
import { getEngineFailure, subscribeEngineFailure } from "@/lib/engine/engineHealth";

export function EngineStatus() {
  const failure = useSyncExternalStore(subscribeEngineFailure, getEngineFailure, () => null);
  if (!failure) return null;
  return (
    <div role="alert" className="sticky top-0 z-50 bg-signal px-4 py-2 text-center text-sm font-semibold text-white">
      {failure} Moves can&apos;t be played or graded until it does.{" "}
      <button onClick={() => location.reload()} className="underline underline-offset-2">
        Reload
      </button>
    </div>
  );
}
