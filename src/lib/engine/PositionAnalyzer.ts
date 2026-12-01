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
 * TOP 3 LINES (MultiPV 3)
 * Each search asks Stockfish for its 3 best moves, not just one. Line 1
 * grades moves (as before); all three power the "Your best moves" panel,
 * which shows a player their real options. (Three lines take more work than
 * one, so within the time cap the search goes a little less deep; still far
 * deeper than beginner mistakes need.)
 *
 * Each search is capped ("go depth 16 movetime 1500": stop at depth 16 or
 * after 1.5 s, whichever comes first) so the list keeps moving. Reviewing an
 * imported game uses REVIEW_GO instead (about 0.6 s a position): a whole
 * game has ~80 positions, and a review should be ready in under a minute. A position
 * is never cut short just because a new move was played: its result is
 * needed for grading.
 *
 * ON-DEMAND CHECKS (evaluate)
 * The chat ("what if I play Nf3?") needs a position that isn't part of the
 * game. evaluate(fen) puts it at the FRONT of the to-do list and returns a
 * promise that resolves with the finished evaluation.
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
import type { InfoLine, Score } from "./uci";

/** One of Stockfish's candidate lines. Score from the side to move's view. */
export type EngineLine = { score: Score; pv: string[] };

/** An engine evaluation of one position. Score is from the SIDE TO MOVE's point of view. */
export type Evaluation = {
  score: Score;
  bestMove: string | null; // UCI, null when the game is over in this position
  pv: string[]; // the line Stockfish expects (first few moves, UCI); the coach explains it
  lines: EngineLine[]; // the top lines (up to LINES), best first; lines[0] matches score/pv
  depth: number;
  final: boolean; // false = search still running (a live, partial result)
};

type Engine = { search(req: SearchRequest): Promise<SearchResult> };

export const ANALYSIS_GO = "go depth 16 movetime 1500";
export const REVIEW_GO = "go depth 14 movetime 600";
const PV_LENGTH = 6; // keep the first 6 half-moves of each line: enough to explain an idea
export const LINES = 3; // how many candidate moves Stockfish reports per position

const toLine = (info: InfoLine): EngineLine => ({ score: info.score, pv: info.pv.slice(0, PV_LENGTH) });

export class PositionAnalyzer {
  private results = new Map<string, Evaluation>();
  private wanted: string[] = [];
  private urgent: string[] = []; // on-demand checks, done before everything else
  private waiters = new Map<string, ((e: Evaluation) => void)[]>();
  private running = false;
  private disposed = false;

  constructor(
    private engine: Engine,
    /** Called with a fresh copy of all results whenever one changes. */
    private onUpdate: (results: ReadonlyMap<string, Evaluation>) => void,
    /** How long to search each position (ANALYSIS_GO while playing, REVIEW_GO for reviews). */
    private go: string = ANALYSIS_GO,
  ) {}

  /** Replace the to-do list (most important position first) and start working. */
  want(fens: string[]) {
    this.wanted = fens;
    void this.work();
  }

  /** Evaluate one position as soon as possible (even if it isn't in the game). */
  evaluate(fen: string): Promise<Evaluation> {
    const done = this.results.get(fen);
    if (done?.final) return Promise.resolve(done);
    return new Promise((resolve) => {
      this.waiters.set(fen, [...(this.waiters.get(fen) ?? []), resolve]);
      if (!this.urgent.includes(fen)) this.urgent.push(fen);
      void this.work();
    });
  }

  dispose() {
    this.disposed = true;
  }

  private nextJob(): string | undefined {
    const pending = (fen: string) => !this.results.get(fen)?.final;
    return this.urgent.find(pending) ?? this.wanted.find(pending);
  }

  /** The work loop. Only one runs at a time; want() just updates the list it reads. */
  private async work() {
    if (this.running) return;
    this.running = true;
    while (!this.disposed) {
      const fen = this.nextJob();
      if (!fen) break;
      const latest = new Map<number, InfoLine>(); // newest line per rank (1, 2, 3)
      const result = await this.engine.search({
        fen,
        go: this.go,
        options: { MultiPV: LINES },
        onInfo: (info) => {
          latest.set(info.multipv, info);
          // Stockfish reports ranks 1, 2, 3 for each depth; publish once the
          // best line (rank 1) has a new result.
          if (info.multipv === 1) {
            this.store(fen, {
              score: info.score,
              bestMove: info.pv[0] ?? null,
              pv: info.pv.slice(0, PV_LENGTH),
              lines: [...latest.entries()].sort(([a], [b]) => a - b).map(([, l]) => toLine(l)),
              depth: info.depth,
              final: false,
            });
          }
        },
      });
      const top = result.lines[0];
      const live = this.results.get(fen);
      this.store(fen, {
        score: top?.score ?? live?.score ?? { type: "cp", value: 0 },
        bestMove: result.bestMove,
        pv: top?.pv.slice(0, PV_LENGTH) ?? live?.pv ?? [],
        lines: result.lines.length > 0 ? result.lines.map(toLine) : (live?.lines ?? []),
        depth: top?.depth ?? live?.depth ?? 0,
        final: true,
      });
    }
    this.running = false;
  }

  private store(fen: string, evaluation: Evaluation) {
    if (this.disposed) return;
    this.results.set(fen, evaluation);
    if (evaluation.final) {
      this.urgent = this.urgent.filter((f) => f !== fen);
      for (const resolve of this.waiters.get(fen) ?? []) resolve(evaluation);
      this.waiters.delete(fen);
    }
    // A NEW Map each time: React only re-renders when it sees a new object.
    this.onUpdate(new Map(this.results));
  }
}
