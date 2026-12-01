/**
 * StockfishEngine.ts — a small, safe remote control for one Stockfish engine.
 *
 * WHERE STOCKFISH ACTUALLY RUNS
 * Stockfish is a C++ program compiled to WebAssembly (WASM) so it can run in
 * the browser. We start it inside a WEB WORKER: a background thread. Thinking
 * hard for a second on the page's main thread would freeze dragging and
 * clicking; in a worker, the page stays smooth. We talk to it only by
 * messages: worker.postMessage("go depth 16") → it replies line by line.
 *
 * WHAT THIS CLASS ADDS ON TOP OF THE RAW WORKER
 * - Start-up handshake: "uci" → wait for "uciok", "isready" → "readyok".
 * - One search at a time: searches QUEUE up, because the engine can only
 *   think about one position at a time and mixing their replies would be chaos.
 * - Cancelling: `isStale()` lets a caller say "never mind" before a queued
 *   search starts, and stop() cuts the running one short.
 * - Typed results: raw text lines are parsed by uci.ts.
 *
 * This file is plain TypeScript (no React). It's NOT unit-tested like the
 * pure files because it needs a real browser Worker; it's checked in the
 * running app instead. The tricky text logic it relies on lives in uci.ts,
 * which IS tested.
 */
import { reportEngineFailure } from "./engineHealth";
import { parseBestMove, parseInfo, type InfoLine } from "./uci";

// Served from /public (copied there by scripts/copy-stockfish.mjs).
const ENGINE_URL = "/stockfish/stockfish-19-lite-single.js";

export type SearchRequest = {
  fen: string;
  go: string; // e.g. "go depth 16" or "go movetime 700"
  options?: Record<string, string | number | boolean>; // UCI options, e.g. { MultiPV: 3 }
  onInfo?: (info: InfoLine) => void; // live updates while thinking
  isStale?: () => boolean; // return true to skip this search if it hasn't started yet
};

export type SearchResult = {
  bestMove: string | null; // UCI move like "e2e4", null if none (game over)
  lines: InfoLine[]; // final line per MultiPV rank, best first
};

type Listener = (line: string) => void;

/** The engine answers "uciok" in well under a second; 20 s means it isn't coming. */
const START_TIMEOUT_MS = 20_000;

export class StockfishEngine {
  private worker: Worker;
  private listeners = new Set<Listener>();
  private queue: Promise<unknown>; // the chain every search waits its turn on
  private searching = false;
  private disposed = false;

  constructor(url: string = ENGINE_URL) {
    this.worker = new Worker(url);
    this.worker.onmessage = (e: MessageEvent) => {
      const line = String(e.data);
      for (const listener of [...this.listeners]) listener(line);
    };
    // If the worker or its .wasm file can't load, say so instead of hanging
    // (engineHealth.ts → a banner on the page).
    this.worker.onerror = () => {
      if (!this.disposed) reportEngineFailure("The chess engine couldn't load in this browser.");
    };
    const slow = setTimeout(() => {
      if (!this.disposed) reportEngineFailure("The chess engine didn't start. Try reloading the page.");
    }, START_TIMEOUT_MS);
    this.queue = this.handshake().finally(() => clearTimeout(slow));
  }

  /** Run one search. It starts after any earlier searches have finished. */
  search(req: SearchRequest): Promise<SearchResult> {
    const run = () => this.runSearch(req);
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => {}); // one failed search mustn't block the rest
    return result;
  }

  /** Ask the running search (if any) to finish now; it still reports its best move. */
  stop() {
    if (this.searching) this.send("stop");
  }

  /** Shut the worker down (when the page/component goes away). */
  dispose() {
    this.disposed = true;
    this.worker.terminate();
    this.listeners.clear();
  }

  // ---- internals ----

  private send(command: string) {
    if (!this.disposed) this.worker.postMessage(command);
  }

  /** Resolve with the first line matching `isDone`; `onLine` sees every line until then. */
  private waitFor(isDone: (line: string) => boolean, onLine?: Listener): Promise<string> {
    return new Promise((resolve) => {
      const listener: Listener = (line) => {
        onLine?.(line);
        if (isDone(line)) {
          this.listeners.delete(listener);
          resolve(line);
        }
      };
      this.listeners.add(listener);
    });
  }

  private async handshake() {
    const uciok = this.waitFor((l) => l === "uciok");
    this.send("uci");
    await uciok;
    await this.isReady();
  }

  private async isReady() {
    const readyok = this.waitFor((l) => l === "readyok");
    this.send("isready");
    await readyok;
  }

  private async runSearch(req: SearchRequest): Promise<SearchResult> {
    if (this.disposed || req.isStale?.()) return { bestMove: null, lines: [] };

    for (const [name, value] of Object.entries(req.options ?? {})) {
      this.send(`setoption name ${name} value ${value}`);
    }
    await this.isReady(); // make sure the options are applied before searching
    this.send(`position fen ${req.fen}`);

    const lines = new Map<number, InfoLine>(); // newest line per MultiPV rank
    this.searching = true;
    const done = this.waitFor(
      (l) => l.startsWith("bestmove"),
      (l) => {
        const info = parseInfo(l);
        if (!info) return;
        lines.set(info.multipv, info);
        req.onInfo?.(info);
      },
    );
    this.send(req.go);
    const bestLine = await done;
    this.searching = false;

    return { bestMove: parseBestMove(bestLine), lines: [...lines.values()].sort((a, b) => a.multipv - b.multipv) };
  }
}
