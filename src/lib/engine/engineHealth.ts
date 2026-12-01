/**
 * engineHealth.ts — remembers whether the Stockfish engine failed to start.
 *
 * WHY: Stockfish runs in a Web Worker from a WebAssembly file. If that file
 * can't load (a very old browser, a blocked download, a broken deploy), the
 * engine simply never answers, and without this the app would sit on
 * "Sir Gambit is thinking…" forever. StockfishEngine reports a failure here;
 * EngineStatus (a banner on every page) shows it to the user.
 *
 * A tiny "store": one value plus a list of listeners to tell when it changes
 * (React reads it with useSyncExternalStore).
 */
let failure: string | null = null;
const listeners = new Set<() => void>();

export function reportEngineFailure(message: string) {
  if (failure) return; // keep the first reason
  failure = message;
  for (const l of listeners) l();
}

export function getEngineFailure(): string | null {
  return failure;
}

export function subscribeEngineFailure(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
