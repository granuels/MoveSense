@AGENTS.md

# MoveSense — AI chess coach

A web app: play chess against Stockfish and get coaching from Claude that is
grounded in engine facts. Portfolio/resume project.

## How to work with the user (important)
- The user is a **beginner** in React/JavaScript. They don't need to understand
  every line, but they want the **logic** of everything: what each file does,
  how data flows, and **why** each choice was made over alternatives.
- Every new file starts with a plain-English header comment explaining its job and
  the reasoning behind it.
- After each phase, add a section to `docs/LEARNING.md` (files table, step-by-step
  data flow, key decisions with "why", glossary terms) and explain it in chat.
- Build phase by phase; verify each one (`npm test`, `npm run lint`,
  `npm run build`) and commit before moving on. Wait for the user to say "next".

## Stack (decided)
- All TypeScript: Next.js (App Router, `src/`), Tailwind, Vitest, Zod.
- chess.js v1 (rules; `move()` throws on illegal moves) + react-chessboard v5
  (uses a single `options` prop). Pieces: public/pieces/fantasy (PIECE_SET in
  boardTheme.tsx).
- Stockfish runs in the browser in a Web Worker (lite-single WASM build).
- LLM: Claude (Haiku 5.5 by default) via the Anthropic API, called only from
  server-side API routes (keeps the key secret; ANTHROPIC_API_KEY in .env.local). Core principle: code and Stockfish compute chess truth;
  the LLM only explains it.

## Layout
`src/app` (pages, later API routes) → `src/components` (dumb UI) +
`src/hooks` (state logic) → `src/lib` (pure logic, no React, unit-tested).

## Roadmap
- [x] Phase 0: setup
- [x] Phase 1: playable board (useChessGame hook with snapshot pattern,
      getGameStatus + tests). Limitation: auto-queen promotion.
- [x] Phase 1.5: Staunty pieces, legal-move dots, click-to-move, captured
      pieces + material (material.ts), centred layout
- [x] Phase 2: Stockfish 19 lite (WASM) in Web Workers (one opponent, one
      analysis), ELO 600–2400 (UCI_Elo ≥1320, MultiPV temperature pick below),
      eval bar, best-move arrow, play as Black, undo to your turn.
      Engine files copied to public/stockfish by postinstall (gitignored).
- [x] Phase 3: move grades (best/good/inaccuracy/mistake/blunder) from the
      drop in winning chances (Lichess thresholds 5/10/15), centipawn loss,
      hanging-piece heuristic, review card + list symbols. Analysis engine now
      evaluates every position once (PositionAnalyzer, newest first, by FEN).
- [x] Redesign: 3-column grid (.play in globals.css): CoachPanel | board |
      BestMoves + MoveList + GameSettings; "lavender court" look (tokens in
      globals.css, Card frame, Cinzel/Kalam/Inter, Fantasy pieces, MIT).
      Light only. Analysis uses MultiPV 3 → "Your best moves" (candidates.ts).
- [x] Game-over banner, single "Guided play" switch (eval bar + best moves),
      beginner-language coach prompt, checkmate fact-sheet schema fix.
- [x] Phase 4: AI coach: /api/coach route (Zod-validated fact sheet → Claude
      Haiku 5.5, effort low, COACH_MODEL override) streamed as SSE; useCoach
      (your moves only, cached, AbortController); evaluations keep the PV line.
- [x] Phase 5: Ask the coach (/api/chat, useChat memory of 12 messages,
      what-if moves checked by Stockfish via whatif.ts + analyzer.evaluate),
      Rewind & Retry (button + clickable mistakes in MoveList), habit tracker
      (habits.ts, useHabits in localStorage, HabitsCard, habit in coach facts).
      No header: logo in a `brand` grid area;
      Game settings card (phones: ⚙ popover); best moves = collapsed dropdown;
      bot shown as BOT_NAME "Sir Gambit" (lib/bot.ts); responsive phone → 4K. stream.server.ts shared by both AI routes.
- [x] Phase 6: /review page. Import from Lichess / Chess.com (/api/import,
      sources.ts) or pasted PGN (pgn.ts); analysis with REVIEW_GO + focus;
      gameSummary.ts (Lichess accuracy formula, turning points, graph data);
      /api/report (report.ts) streamed via useReport; AdvantageGraph,
      ReviewSummary, ReviewCoach (chat gets turning points); BrandNav tabs.
- [x] Phase 7: ship-ready. guard.server.ts (per-IP rate limits, daily AI
      budget MAX_AI_REQUESTS_PER_DAY, 32 KB bodies, friendly 429s), Claude
      timeout/retries + JSON log line with TTFT/tokens/cost (cost.ts),
      engine-failure banner, error/404/about pages, security headers, README
      + .env.example, Staunty removed (non-commercial licence).
- [x] Prompt-injection hardening: safeText.ts (SafeSan/SafeScore/SafeLabel/
      SafeHabitTitle in every Zod schema, cleanLabel on PGN headers,
      <fact_sheet>/<player_question> tags, SAFETY_RULES in all 3 prompts).
- [ ] Deploy: waits until the repo is on the user's PERSONAL GitHub (no
      GitHub actions until they say so; check repo-local git author first).

Keep this roadmap updated as phases complete.
