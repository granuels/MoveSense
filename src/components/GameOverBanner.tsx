/**
 * GameOverBanner.tsx — the "game over" announcement laid over the board.
 *
 * WHY: when the game ended, only a small status line changed, so it looked
 * as if the bot had simply stopped playing. Now the result is announced
 * clearly, on the board where you're already looking:
 *   win  → "Victory!"   loss → "Defeat"   draw → "Draw"
 * with how it ended and in how many moves, plus two buttons:
 *   New game           – start again
 *   Look at the board  – hide the banner to study the final position
 *
 * "Dumb": the page tells it the result; it only reports button clicks.
 */
type Props = {
  outcome: "win" | "loss" | "draw";
  detail: string; // e.g. "You checkmated Sir Gambit (1600) in 63 moves."
  onNewGame: () => void;
  onClose: () => void;
};

const TITLES = {
  win: { icon: "♛", title: "Victory!", color: "text-accent" },
  loss: { icon: "♚", title: "Defeat", color: "text-signal" },
  draw: { icon: "½", title: "Draw", color: "text-gilt" },
} as const;

export function GameOverBanner({ outcome, detail, onNewGame, onClose }: Props) {
  const t = TITLES[outcome];
  return (
    <div className="absolute inset-0 z-10 grid place-items-center bg-[#271f3d]/35 p-4" role="dialog" aria-label="Game over">
      <div className="card seal-pop flex w-full max-w-sm flex-col items-center gap-3 px-8 py-7 text-center">
        <span className="grid size-16 place-items-center rounded-full border-2 border-gilt/70 bg-wash text-4xl text-ink">{t.icon}</span>
        <h2 className={`font-display text-4xl font-bold tracking-wide ${t.color}`}>{t.title}</h2>
        <p className="text-muted">{detail}</p>
        <div className="mt-2 grid w-full grid-cols-2 gap-2">
          <button
            onClick={onClose}
            className="rounded-md border border-gilt/50 bg-card px-3 py-2 text-sm font-semibold transition hover:bg-wash"
          >
            Look at the board
          </button>
          <button
            onClick={onNewGame}
            className="rounded-md bg-accent px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110"
          >
            New game
          </button>
        </div>
      </div>
    </div>
  );
}
