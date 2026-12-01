/**
 * PositionAnalyzer.ts — evaluates every position of the game, once each.
 *
 * WHY THIS EXISTS (what changed from Phase 2)
 * In Phase 2 the analysis engine only cared about the CURRENT position, and
 * it dropped it as soon as the position changed. That's fine for an eval bar
 * but useless for grading moves: grading your move needs the evaluation
 * BEFORE it and AFTER it, and the "after" position only lives for the second
 * or so the bot is thinking. So now analysis works like a to-do list:
 *
 *   want([newest position, …, oldest])  → "these are the positions I care about"
 *   the analyzer works through them one at a time, newest first, skipping
 *   any it has already finished, and remembers every result (by FEN).
 *
 * Each search is capped ("go depth 16 movetime 1500": stop at depth 16 or
 * after 1.5 s, whichever comes first) so the list keeps moving. A position
 * is never cut short just because a new move was played: its result is
 * needed for grading.
 *
 * LIVE UPDATES
 * While a position is being searched, each deeper result is stored with
 * `final: false` (the eval bar uses these so it moves straight away). When
 * the search ends, the result becomes `final: true`; only final results are
 * used for grading, so a grade never flickers.
 *
 * Plain TypeScript, no React. It takes any object with a `search` method,
 * so the tests (PositionAnalyzer.test.ts) can hand it a fake engine.
 */
import type { SearchRequest, SearchResult } from "./StockfishEngine";
import type { Score } from "./uci";

/** An engine evaluation of one position. Score is from the SIDE TO MOVE's point of view. */
export type Evaluation = {
  score: Score;
  bestMove: string | null; // UCI, null when the game is over in this position
  pv: string[]; // the line Stockfish expects (first few moves, UCI); the coach explains it
  depth: number;
  final: boolean; // false = search still running (a live, partial result)
};

type Engine = { search(req: SearchRequest): Promise<SearchResult> };

export const ANALYSIS_GO = "go depth 16 movetime 1500";
const PV_LENGTH = 6; // keep the first 6 half-moves of each line: enough to explain an idea

export class PositionAnalyzer {
  private results = new Map<string, Evaluation>();
  private wanted: string[] = [];
  private running = false;
  private disposed = false;

  constructor(
    private engine: Engine,
    /** Called with a fresh copy of all results whenever one changes. */
    private onUpdate: (results: ReadonlyMap<string, Evaluation>) => void,
  ) {}

  /** Replace the to-do list (most important position first) and start working. */
  want(fens: string[]) {
    this.wanted = fens;
    void this.work();
  }

  dispose() {
    this.disposed = true;
  }

  private nextJob(): string | undefined {
    return this.wanted.find((fen) => !this.results.get(fen)?.final);
  }

  /** The work loop. Only one runs at a time; want() just updates the list it reads. */
  private async work() {
    if (this.running) return;
    this.running = true;
    while (!this.disposed) {
      const fen = this.nextJob();
      if (!fen) break;
      const result = await this.engine.search({
        fen,
        go: ANALYSIS_GO,
        options: { MultiPV: 1 },
        onInfo: (info) => {
          if (info.multipv === 1) {
            this.store(fen, { score: info.score, bestMove: info.pv[0] ?? null, pv: info.pv.slice(0, PV_LENGTH), depth: info.depth, final: false });
          }
        },
      });
      const top = result.lines[0];
      const live = this.results.get(fen);
      this.store(fen, {
        score: top?.score ?? live?.score ?? { type: "cp", value: 0 },
        bestMove: result.bestMove,
        pv: top?.pv.slice(0, PV_LENGTH) ?? live?.pv ?? [],
        depth: top?.depth ?? live?.depth ?? 0,
        final: true,
      });
    }
    this.running = false;
  }

  private store(fen: string, evaluation: Evaluation) {
    if (this.disposed) return;
    this.results.set(fen, evaluation);
    // A NEW Map each time: React only re-renders when it sees a new object.
    this.onUpdate(new Map(this.results));
  }
}
