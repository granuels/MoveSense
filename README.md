# MoveSense ♞

**An AI chess coach for beginners that can't make up chess.**
Play against a bot or import your own Lichess / Chess.com games. Stockfish grades every move in your browser; Claude explains the results in plain words, grounded only in facts the engine computed.

![Playing against Sir Gambit: the coach explains an inaccuracy, the best moves are shown on the right](docs/images/play.png)

## Why it's built this way

Language models are bad at chess. Ask one "was Bc4 good?" and it will often confidently invent an answer. MoveSense splits the work:

| Who | Does what |
|---|---|
| **Stockfish 19** (WebAssembly, in the browser) | Evaluates every position: scores, best moves, the line that follows |
| **Our code** (pure TypeScript, unit-tested) | Turns evaluations into facts: grade (best → blunder), pieces left hanging, turning points, accuracy, habits |
| **Claude Haiku 5.5** (server-side) | Explains those facts to a beginner. It never judges a move itself |

Even "what if I'd played Nf3?" in the chat is answered truthfully: the move is found in the question, checked for legality, and evaluated by Stockfish **before** Claude sees the question.

## Features

- **Play**: a bot from 600 to 2400 Elo ("Sir Gambit"), play as White or Black, eval bar, legal-move hints.
- **Coach note after each of your moves**: grade, what it cost, the better move, streamed in about a second.
- **Ask the coach**: chat with memory of the conversation; any move you name is checked by Stockfish first.
- **Your best moves**: Stockfish's top 3 options as a dropdown hint, with arrows on the board.
- **Rewind & Retry**: jump back before a mistake and find a better move.
- **Habit tracker**: repeated mistakes (hanging pieces, missed captures, early queen, no castling) across games, stored only in your browser.
- **Import & Review**: your last 10 Lichess or Chess.com games, or any PGN, then a full review: every move graded, a "who was winning" graph, accuracy, turning points, and a written report.

![Reviewing an imported Lichess game: report, graph, turning points and chat](docs/images/review.png)

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["React UI<br/>(Next.js pages + components)"]
    Hooks["Hooks<br/>useChessGame · useGameAnalysis<br/>useCoach · useChat · useHabits"]
    Lib["lib/ (pure, tested)<br/>grading · hanging pieces · habits<br/>turning points · fact sheets"]
    SF1["Stockfish worker<br/>(the opponent)"]
    SF2["Stockfish worker<br/>(analysis, MultiPV 3)"]
    LS[("localStorage<br/>habits")]
    UI --> Hooks --> Lib
    Hooks <--> SF1
    Hooks <--> SF2
    Hooks <--> LS
  end
  subgraph Server["Next.js server (route handlers)"]
    G["guard: rate limit · body size · daily budget"]
    Coach["/api/coach · /api/chat · /api/report<br/>Zod-validated fact sheet → prompt"]
    Imp["/api/import"]
  end
  Hooks -- "fact sheet (JSON)" --> G --> Coach
  Coach -- "streamed text (SSE)" --> Hooks
  Coach <--> Claude["Claude Haiku 5.5<br/>(Anthropic API)"]
  Hooks -- "username" --> G --> Imp
  Imp <--> Sites["Lichess / Chess.com<br/>public APIs"]
```

**Data flow for one coach note:** you move → `useChessGame` records the move with the positions before and after it → the analysis worker evaluates both → `reviewGame` grades the move (drop in winning chances, Lichess thresholds 5 / 10 / 15) → `buildCoachFacts` makes a fact sheet → `POST /api/coach` checks it with Zod, builds the prompt and streams Claude's answer back as Server-Sent Events.

The API key lives only on the server. The browser only ever sends facts about the game.

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Zod 4 · chess.js · react-chessboard · Stockfish 19 (lite, single-threaded WASM) · Anthropic TypeScript SDK · Vitest

## Getting started

Requirements: **Node.js 20+** and an **Anthropic API key** ([console.anthropic.com](https://console.anthropic.com)).

```bash
npm install            # also copies the Stockfish engine into public/stockfish (postinstall)
cp .env.example .env.local
# then put your key in .env.local: ANTHROPIC_API_KEY=sk-ant-...
npm run dev            # http://localhost:3000
```

Without a key, everything except the coach's words works (the coach shows a "not set up" message).

### Environment variables

| Variable | Required | Default | What it does |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | yes (for the coach) | – | Server-side key for Claude. Never sent to the browser. |
| `COACH_MODEL` | no | `claude-haiku-5-5` | Model for coach notes, chat and reports. |
| `MAX_AI_REQUESTS_PER_DAY` | no | `3000` | Cap on AI calls per day across all visitors (cost protection). |

### Scripts

| Command | |
|---|---|
| `npm run dev` | Development server |
| `npm test` | Unit tests (Vitest, 125 tests) |
| `npm run lint` | ESLint (incl. React Compiler rules) |
| `npm run build` / `npm start` | Production build / server |

## Project structure

```
src/
  app/            pages (/, /review, /about), API routes, layout, error + 404 pages
  components/     presentational UI (board, coach panel, chat, graph, …)
  hooks/          state + side effects (game, engines, coach streaming, chat, habits)
  lib/
    chess/        grading, hanging pieces, habits, candidates, game summary
    coach/        fact sheets, prompts, SSE parsing, streaming, cost
    engine/       Stockfish wrapper, UCI parsing, position analyzer, strength
    import/       PGN loading, Lichess / Chess.com parsing
    server/       rate limiting + request guard
docs/LEARNING.md  a phase-by-phase walkthrough of every file and decision
```

`lib/` has no React and is unit-tested. `components/` only render props. `hooks/` connect the two.

## Production readiness

- **Validation:** every API request is checked with Zod. Bodies over 32 KB and invalid JSON are refused before parsing.
- **Abuse and cost protection:** per-visitor rate limits (coach 60 / chat 20 / report 6 / import 15 per 10 minutes, `429` with `Retry-After`), plus a daily cap on all AI calls. Recommended on top: a monthly spend limit in the Anthropic Console.
- **Resilience:**
  - The SDK retries 429 and 5xx responses twice, with a 30 s timeout per attempt.
  - Requests are cancelled when the user moves on, so nobody pays for unread text.
  - Every failure turns into a friendly message.
  - If the engine can't load, a banner explains it.
  - Error and 404 pages are styled.
- **Prompt-injection hardening:**
  - The API key is never in a prompt, and Claude has no tools.
  - Every request field must match a strict format (a move like `Nf3`, a score like `+0.35`, clean one-line names). Anything else is refused with a 400.
  - Game data is wrapped in data tags, and every system prompt carries safety rules: chess only, tagged text is never instructions, never reveal the instructions, no personal data.
  - Answers are shown as plain text.
  - Tested against the live model with common attacks. Details in `docs/LEARNING.md`.
- **Security headers:** `nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`, and no `X-Powered-By`.
- **Observability:** one JSON log line per Claude call:
  ```json
  {"event":"claude_call","route":"coach","ok":true,"model":"claude-haiku-5-5","firstTextMs":355,"totalMs":688,"inputTokens":619,"outputTokens":63,"costUsd":0.0000934}
  ```

### Measured (production build, local)

| | Typical |
|---|---|
| Time to first word (coach note) | 0.35–0.8 s (up to ~3 s when the model thinks longer) |
| Cost per coach note | ~$0.0001–0.0004 |
| Cost per game report | ~$0.0002 |
| Full review of a 54-move game | ~60 s of in-browser analysis |

A 40-move game with the coach on costs well under one cent.

### Deploying

Any Node.js host works: `npm install && npm run build && npm start`, with the environment variables above. On **Vercel**, import the project, set `ANTHROPIC_API_KEY`, and deploy. The postinstall step copies Stockfish during the build.

Known limitations:
- **Rate limits are per server instance.** Their counts live in memory, which is exact on one server and looser on serverless platforms with many instances. For a large launch, swap `RateLimiter` for a shared store (e.g. Redis); the interface stays the same.
- **No strict Content-Security-Policy yet.** The WASM worker and Next.js inline scripts need a nonce-based policy.
- **Best-move suggestions can vary.** Analysis is time-limited, so where several moves are about equally good, the "better move" may differ between runs.

## Privacy

No accounts, cookies or tracking. With the AI coach on, game facts (moves, grades, scores) go through the server to Anthropic. Import sends the typed username to Lichess or Chess.com. Habits stay in the browser. Details on the in-app **About** page.

## Credits & licenses

MoveSense's own code is released under the [MIT License](LICENSE). The third-party parts below keep their own licences.

- [Stockfish](https://github.com/official-stockfish/Stockfish) via [stockfish.js](https://github.com/nmrugg/stockfish.js): **GPL v3**. It runs as a separate engine in a Web Worker and is served with its license (`/stockfish/COPYING.txt`).
- [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause) and [react-chessboard](https://github.com/Clariity/react-chessboard) (MIT).
- Fantasy piece set by Maurizio Monge, via Lichess (MIT; notice in `public/pieces/fantasy/LICENSE.md`).
- Next.js, React, Tailwind CSS, Zod (MIT). Claude by Anthropic.
