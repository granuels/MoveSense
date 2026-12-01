# MoveSense — Learning Journal

This file explains the *logic* behind the code: what each piece does, how it
works, and **why** we chose it. One section per phase. Read it top to bottom
once, then use it as a reference (and as interview prep).

---

## The big picture

```
┌──────────────── BROWSER ─────────────────┐        ┌────── SERVER ───────┐
│  Board UI (react-chessboard)             │        │  (Next.js API routes)│
│     ↕                                    │  HTTP  │  Coach endpoint      │
│  Rules (chess.js) ── "is this legal?"    │ ─────► │  builds prompt,      │
│     ↕                                    │  SSE   │  calls Claude,       │
│  Stockfish (Web Worker) ── "how good?"   │ ◄───── │  streams reply       │
│     ↕                                    │        │                      │
│  Classifier + heuristics ── "blunder?"   │        │  Game importer       │
└──────────────────────────────────────────┘        └──────────────────────┘
```

**Core principle — "deterministic truth, LLM explanation":**
Everything that must be *correct* (legal moves, evaluations, "is this a
blunder?") is computed by code and Stockfish. The LLM (Claude) never
calculates chess — it only translates those facts into plain English.
Why: LLMs hallucinate chess moves; Stockfish is near-perfect but mute.
Combining them gives advice that is both correct and understandable.

---

## Phase 0 — Project setup

| Choice | Why |
|---|---|
| **TypeScript everywhere** | One language for browser + server = less to learn, shared types (e.g. a `GameSnapshot` type used by both sides). Types catch mistakes (like passing a number where a square name is expected) before you run anything. |
| **Next.js** | Gives us a React frontend *and* a backend (API routes) in one project, one deploy. The backend is needed later to hide the Claude API key — anything in the browser is visible to users. |
| **Tailwind CSS** | Style by adding classes (`p-4 rounded-lg`) right in the markup; no separate CSS files to keep in sync. |
| **Vitest** | Fast test runner. `npm test` runs every `*.test.ts` file. |
| **Zod** (installed, used later) | Validates data coming from outside (PGNs, API payloads) so bad input gives a clear error instead of a crash deep in the code. |

### Folder layout
```
src/
  app/         pages (Next.js routes). page.tsx = the "/" page
  components/  visual pieces of UI (dumb: display + report clicks)
  hooks/       React state logic (the "brains" components use)
  lib/         pure logic with no React — easiest to test & reuse
docs/          this journal
```
The split is a **dependency direction**: `app → components/hooks → lib`.
`lib` never imports React, so the chess logic can run anywhere (tests,
server, a Web Worker).

### Commands
- `npm run dev` → start the app at http://localhost:3000
- `npm test` → run unit tests
- `npm run lint` → check code for common mistakes

---

## Phase 1 — A playable board

### Files and their jobs
| File | Job | Analogy |
|---|---|---|
| `lib/chess/gameStatus.ts` | Turns chess.js's many yes/no checks into one status ("White to move", "Checkmate", "Draw by stalemate") | The referee's announcement |
| `hooks/useChessGame.ts` | Holds the game, exposes `makeMove / undo / reset` | The brain |
| `components/ChessBoard.tsx` | Draws the board, reports drags | The eyes & hands |
| `components/GamePanel.tsx` | Status line, move list, buttons | The scoresheet |
| `app/page.tsx` | Wires brain → board + panel | The table everything sits on |

### What happens when you drag e2 → e4
1. `react-chessboard` detects the drop and calls `onPieceDrop("e2","e4")`.
2. `ChessBoard` passes that to `onMove` → `page.tsx` → `game.makeMove`.
3. `useChessGame` asks **chess.js**: `chess.move({from:"e2", to:"e4"})`.
   - Illegal? chess.js throws → we catch it → return `null` → board snaps
     the piece back.
   - Legal? chess.js updates its internal game.
4. We take a **snapshot** (fen, status, history, pgn) and put it in React state.
5. React sees new state → redraws board + panel with the new position.

### Key decisions
- **Separate rules from pictures.** chess.js knows rules but can't draw;
  react-chessboard draws but knows no rules. Keeping them separate means
  we can swap either one without touching the other, and the rules can be
  tested without a screen.
- **"Dumb" components.** `ChessBoard` and `GamePanel` only display props and
  report events. All decisions live in the hook. When something's wrong, you
  know where to look.
- **The snapshot pattern.** chess.js changes itself in place, but React only
  redraws when it sees a *new* value. So after each change we copy what the
  UI needs into a fresh object and store that. (The linter first caught us
  reading the live chess.js object during render — a real bug class where
  the screen silently shows stale data.)
- **Derived, not duplicated.** Status/history are computed *from* the game
  every time, never stored separately — so they can't disagree with the board.
- **Pure functions for logic.** `getGameStatus` only reads input and returns
  output, so `gameStatus.test.ts` can test checkmate/stalemate/etc. with
  hand-picked positions in milliseconds.

### Known limitation (to fix later)
Pawns always promote to a queen. A piece-picker comes in the polish phase.

---

## Phase 1.5 — Look & feel (chess.com-style board)

### Files and their jobs
| File | Job | Analogy |
|---|---|---|
| `components/boardTheme.tsx` | Square colours, piece artwork (Staunty), highlight styles | The paint and the piece set |
| `public/pieces/staunty/` | The 12 piece SVGs + their license/credit | The box the pieces come in |
| `lib/chess/material.ts` | Who captured what, and who's ahead in points | The captured-pieces tray |
| `components/PlayerBar.tsx` | Name, captured pieces, "+N" lead above/below the board | The nameplate at each side of the table |
| `components/ChessBoard.tsx` | Now also: selection, dots, click-to-move, highlights | The eyes & hands, now pointing too |

### What happens when you click a piece, then a dot
1. Click the knight on g1 → `react-chessboard` calls `onSquareClick("g1")`.
2. `ChessBoard` asks `getTargets("g1")` → the hook asks chess.js
   `moves({ square: "g1" })` → `[f3, h3]`. Non-empty, so g1 becomes **selected**.
3. `ChessBoard` builds `squareStyles`: a tint on g1, a dot on f3 and h3
   (a ring instead of a dot where the move would capture).
4. Click f3 → it's in the target list → `onMove("g1","f3")` — the exact same
   path a drag uses. The selection is cleared.
5. The hook's new snapshot carries `lastMove` (tinted), `checkSquare` (red
   glow) and `material` (feeds the player bars).

### Key decisions
- **The board still knows no rules.** It asks "where can this go?" through a
  callback; chess.js answers. Same separation as Phase 1.
- **Selection is screen state, so it lives in the component, not the hook.**
  It's stored together with the fen it was made in, so any move, undo or reset
  makes an old selection stop counting automatically — no cleanup code.
- **Captures from history, lead from the board.** The list of captured pieces
  comes from chess.js's move records; the "+N" counts material still on the
  board, because promotion changes material without any capture.
- **Panel height via `absolute inset-0`.** Absolutely positioned content
  doesn't make its parent taller, so the panel always matches the board
  column and long move lists scroll instead of stretching the page.
- **One size variable (`--board`)**, the smallest of "fits the width" and
  "fits the height", so the board is as big as the window allows.
- **Piece license.** Staunty is CC BY-NC-SA 4.0: free with credit, for
  non-commercial use. Fine for a portfolio; swap it if the app ever earns money.

---

## Phase 2 — Stockfish: a real opponent, eval bar, best-move arrow

### What Stockfish is, and how we use it
Stockfish is a free, open-source chess **engine**: a program that looks at a
position, searches millions of possible continuations, and reports the best
move and a score. It's far stronger than any human. It is NOT a library we
`import` into our code: it's a separate program (C++ compiled to
**WebAssembly** so browsers can run it) that we start in a **Web Worker** and
talk to by sending text commands, like chatting with it.

How it gets into the app:
1. `npm install` downloads the `stockfish` package (pinned in package.json).
2. The `postinstall` script (`scripts/copy-stockfish.mjs`) copies two files,
   `stockfish-19-lite-single.js` + `.wasm` (~1.9 MB), into `public/stockfish/`.
3. The browser loads them from `/stockfish/…` when the page starts a worker.
They're not committed to git; every install (including the deploy server)
recreates them.

### Files and their jobs
| File | Job | Analogy |
|---|---|---|
| `lib/engine/uci.ts` | Reads Stockfish's text replies; converts scores to a bar % and "+0.22" | The interpreter |
| `lib/engine/strength.ts` | Maps a rating (600–2400) to engine settings; picks "human" mistakes below 1320 | The handicap rules |
| `lib/engine/StockfishEngine.ts` | Starts the worker, queues searches, cancels stale ones | The engine's remote control |
| `hooks/useEngine.ts` | Gives a component its own engine while it's on screen | The power switch |
| `hooks/useBotOpponent.ts` | On the bot's turn: ask its engine, play the move | The opponent across the table |
| `hooks/useAnalysis.ts` | A second, full-strength engine for the eval bar + arrow | The TV commentator |
| `components/EvalBar.tsx` | Vertical who's-winning bar | The scoreboard |
| `components/GameSettings.tsx` | Strength slider, play as White/Black, hint toggles | The settings dial |
| `scripts/copy-stockfish.mjs` | Copies the engine files into `/public` on install | The delivery driver |

### What happens after you play e4 (vs the bot)
1. Your move goes through `makeMove` exactly as before (chess.js checks it).
2. The new fen means it's now the bot's turn, so `useBotOpponent`'s effect runs:
   it sends `setoption …` (strength), `position fen …`, `go movetime 700`.
3. Stockfish thinks in its worker (the page stays smooth) and replies
   `bestmove g7g6`. Below 1320 it instead replies with its top 6 moves and
   scores, and `pickMove` chooses one, sometimes a worse one on purpose.
4. After a short minimum "thinking" pause, the hook calls `makeMove("g7","g6")`.
5. Meanwhile `useAnalysis` analyses every new position with its own engine.
   Each `info depth …` line updates the eval bar, so it glides as the engine
   looks deeper; `pv[0]` (the first move of its main line) is the arrow.

### Key decisions
- **Stockfish in the browser, not on a server.** Free to run, no server load,
  works offline, and instant. The "lite single-threaded" build is small and
  needs no special security headers (the multi-threaded one does).
- **A Web Worker.** Searching blocks whatever thread it runs on; in a worker
  it can't freeze the board.
- **Two engines.** The opponent's engine is deliberately weakened; the eval
  bar needs full strength, and can then update while the bot thinks.
- **Two strength modes.** Stockfish's calibrated limiter only goes down to
  1320, so below that we pick among its top moves with a "temperature":
  realistic beginner mistakes instead of random moves. Below-1320 ratings
  are our approximation, not calibrated.
- **Cancel stale work.** Every search is tied to one position. If you undo or
  start a new game mid-search, the cleanup marks it cancelled, so a late
  answer about an old position is thrown away instead of played.
- **Undo goes back to your turn** (your move + the bot's reply).
- **License.** Stockfish is GPLv3. Shipping it to browsers counts as
  distributing it, so this project's source must stay public under a
  GPL-compatible license; its license text is shipped as
  `public/stockfish/COPYING.txt`.

---

## Glossary
- **FEN** — one line of text describing a full position, e.g.
  `rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1`.
  Ranks 8→1 separated by `/`, letters = pieces (uppercase White), digits =
  empty squares, then side to move, castling rights, en-passant square, move clocks.
- **PGN** — the standard text format for a *whole game* (moves + metadata).
  What Chess.com/Lichess export.
- **SAN** — short move notation: `e4`, `Nf3`, `Qxh7#`, `O-O`.
- **Hook** — a React function (`useSomething`) that gives a component state
  and actions.
- **Props** — inputs passed from a parent component to a child.
- **State** — data that, when changed, makes React redraw the screen.
- **Material** — the point value of the pieces on the board (pawn 1, knight 3,
  bishop 3, rook 5, queen 9). "+2" means that side has 2 more points.
- **SVG** — an image format made of shapes instead of pixels, so it stays
  sharp at any size. All the piece artwork is SVG.
- **CSS variable** — a named value (`--board`) that many styles can share, so
  changing it in one place resizes everything that uses it.
- **Engine** — a program that plays/analyses chess (Stockfish).
- **UCI** — the text protocol engines speak (`position …`, `go …`, `bestmove …`).
- **Centipawn (cp)** — 1/100 of a pawn; "+150" = White is 1.5 pawns better.
- **Depth** — how many moves ahead the engine has searched.
- **PV (principal variation)** — the line of moves the engine expects.
- **MultiPV** — asking the engine for its top N moves instead of just one.
- **WebAssembly (WASM)** — a fast binary format that lets browsers run code
  written in languages like C++.
- **Web Worker** — a background thread in the browser; heavy work there
  doesn't freeze the page.
- **Elo** — a rating number for playing strength (beginner ~600–1000,
  club player ~1500, master ~2200+).
