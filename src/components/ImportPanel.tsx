/**
 * ImportPanel.tsx — "bring a game to review", three ways:
 *
 *   [ Lichess | Chess.com | PGN ]
 *   Lichess / Chess.com: type a username → "Find games" → your 10 most
 *     recent games (opponent, result, speed, date) → click one.
 *   Paste PGN: paste the text any chess site exports → "Review".
 *
 * Fetching goes through OUR server (/api/import), which talks to the chess
 * sites and returns one tidy format (see app/api/import/route.ts).
 * The panel doesn't parse games itself: it hands the PGN (and the username,
 * so we know which side you played) to `onLoad`, which returns an error
 * message if the game can't be read.
 *
 * The last username is remembered in localStorage (per site), so coming
 * back to review the next game is one click. It's filled into the box by an
 * effect AFTER the first render: the server (which pre-renders the page) has
 * no localStorage, and both first renders must match.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import type { GameSummary, Source } from "@/lib/import/sources";
import { Card } from "./Card";

type Props = {
  onLoad: (pgn: string, username: string | null) => string | null; // returns an error, or null if loaded
};

type Tab = Source | "pgn";
const TABS: { id: Tab; label: string }[] = [
  { id: "lichess", label: "Lichess" },
  { id: "chesscom", label: "Chess.com" },
  { id: "pgn", label: "PGN" },
];

const remembered = (source: Source) => {
  try {
    return localStorage.getItem(`movesense.user.${source}`) ?? "";
  } catch {
    return "";
  }
};

export function ImportPanel({ onLoad }: Props) {
  const [tab, setTab] = useState<Tab>("lichess");
  return (
    <Card title="Import Your Game" className="min-h-0 flex-1">
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-5 pt-2 pb-5">
        <p className="text-sm text-muted">
          Bring in a game you played anywhere. Stockfish grades every move, finds the turning points, and the coach writes you a report.
        </p>
        <div role="tablist" className="grid grid-cols-3 overflow-hidden rounded-md border border-gilt/50 bg-card text-sm">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`px-2 py-1 font-semibold transition ${tab === t.id ? "bg-accent text-white" : "text-muted hover:bg-wash hover:text-ink"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab === "pgn" ? <PastePgn onLoad={onLoad} /> : <FromSite key={tab} source={tab} onLoad={onLoad} />}
      </div>
    </Card>
  );
}

/** Username → recent games → pick one. */
function FromSite({ source, onLoad }: { source: Source; onLoad: Props["onLoad"] }) {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (inputRef.current && !inputRef.current.value) inputRef.current.value = remembered(source);
  }, [source]);
  const [state, setState] = useState<{ kind: "idle" } | { kind: "loading" } | { kind: "error"; message: string } | { kind: "games"; games: GameSummary[]; user: string }>({
    kind: "idle",
  });

  async function find(e: React.FormEvent) {
    e.preventDefault();
    const name = inputRef.current?.value.trim() ?? "";
    if (!name) return;
    setState({ kind: "loading" });
    try {
      const response = await fetch(`/api/import?source=${source}&user=${encodeURIComponent(name)}`);
      const data = await response.json();
      if (!response.ok) return setState({ kind: "error", message: data.error ?? "Something went wrong." });
      try {
        localStorage.setItem(`movesense.user.${source}`, name);
      } catch {
        // storage blocked (private window): fine, just not remembered
      }
      setState(data.games.length === 0 ? { kind: "error", message: "No finished standard games found for that player." } : { kind: "games", games: data.games, user: name });
    } catch {
      setState({ kind: "error", message: "Couldn't reach the server. Check your connection." });
    }
  }

  function pick(game: GameSummary, name: string) {
    const error = onLoad(game.pgn, name);
    if (error) setState({ kind: "error", message: error });
  }

  return (
    <>
      <form onSubmit={find} className="flex gap-2">
        <input
          ref={inputRef}
          placeholder="Username"
          aria-label="Username"
          maxLength={30}
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-md border border-gilt/50 bg-card px-3 py-1.5 text-sm outline-none placeholder:text-muted/70 focus:border-accent"
        />
        <button
          type="submit"
          disabled={state.kind === "loading"}
          className="rounded-md bg-accent px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-white transition hover:brightness-110 disabled:opacity-40"
        >
          {state.kind === "loading" ? "Finding…" : "Find games"}
        </button>
      </form>
      {state.kind === "error" && <p className="text-sm text-signal">{state.message}</p>}
      {state.kind === "games" && (
        <div className="relative min-h-40 flex-1">
          <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto pr-1 lg:absolute lg:inset-0 lg:max-h-none">
            {state.games.map((g) => (
              <li key={g.id}>
                <GameRow game={g} user={state.user} onPick={() => pick(g, state.user)} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

/** One game in the list: "vs opponent (rating) · Won · blitz · 1 Dec". */
function GameRow({ game, user, onPick }: { game: GameSummary; user: string; onPick: () => void }) {
  const youWhite = game.white.name.toLowerCase() === user.toLowerCase();
  const opponent = youWhite ? game.black : game.white;
  const outcome =
    game.result === "1/2-1/2" ? "Draw" : game.result === "*" ? "Unfinished" : (game.result === "1-0") === youWhite ? "Won" : "Lost";
  const tone = outcome === "Won" ? "text-[#5e8c6a]" : outcome === "Lost" ? "text-signal" : "text-muted";
  const date = new Date(game.playedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return (
    <button onClick={onPick} className="flex w-full items-center gap-2.5 rounded-md border border-transparent px-2 py-1.5 text-left transition hover:border-gilt/50 hover:bg-wash">
      <span className={`size-3 shrink-0 rounded-full ring-1 ring-muted/60 ${youWhite ? "bg-white" : "bg-[#1c1730]"}`} title={youWhite ? "You played White" : "You played Black"} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">
          vs {opponent.name}
          {opponent.rating ? <span className="font-normal text-muted"> ({opponent.rating})</span> : null}
        </span>
        <span className="block text-xs text-muted">
          {game.speed ?? "game"} · {date}
        </span>
      </span>
      <span className={`text-sm font-bold ${tone}`}>{outcome}</span>
    </button>
  );
}

/** A text box for a pasted PGN. */
function PastePgn({ onLoad }: { onLoad: Props["onLoad"] }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError(onLoad(text, null));
      }}
      className="flex min-h-0 flex-1 flex-col gap-2"
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={'[White "You"]\n[Black "Friend"]\n\n1. e4 e5 2. Nf3 Nc6 …'}
        aria-label="PGN text"
        spellCheck={false}
        className="min-h-36 flex-1 resize-none rounded-md border border-gilt/50 bg-card px-3 py-2 font-mono text-xs outline-none placeholder:text-muted/60 focus:border-accent"
      />
      {error && <p className="text-sm text-signal">{error}</p>}
      <button type="submit" disabled={!text.trim()} className="rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-40">
        Review this game
      </button>
    </form>
  );
}
