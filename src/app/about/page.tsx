/**
 * about/page.tsx — "/about": what MoveSense is, where your data goes, and
 * credits for the open-source parts it's built on.
 *
 * WHY A PAGE LIKE THIS IS NEEDED TO SHIP
 *   - Stockfish is licensed under the GPL v3. Sharing it (our site sends it
 *     to every visitor's browser) requires telling people it's Stockfish,
 *     giving them the license, and pointing to its source code.
 *   - The chess pieces (MIT) ask for their notice to be kept.
 *   - Visitors deserve to know what's sent where: the AI coach sends game
 *     facts to Anthropic; imports ask Lichess / Chess.com for public games.
 * A server component (no "use client"): it's plain text, so Next.js renders
 * it once at build time.
 */
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About & credits · MoveSense",
  description: "How MoveSense works, what data it uses, and the open-source projects it's built on.",
};

const CREDITS = [
  { name: "Stockfish 19", what: "the chess engine (in your browser, via stockfish.js)", license: "GPL v3", href: "https://github.com/official-stockfish/Stockfish", extra: { label: "stockfish.js source", href: "https://github.com/nmrugg/stockfish.js" }, licenseHref: "/stockfish/COPYING.txt" },
  { name: "chess.js", what: "the rules of chess", license: "BSD-2-Clause", href: "https://github.com/jhlywa/chess.js" },
  { name: "react-chessboard", what: "the board", license: "MIT", href: "https://github.com/Clariity/react-chessboard" },
  { name: "Fantasy pieces", what: "piece artwork by Maurizio Monge", license: "MIT", href: "https://github.com/maurimo/chess-art", licenseHref: "/pieces/fantasy/LICENSE.md" },
  { name: "Claude (Anthropic)", what: "the coach's words: notes, chat and reports", license: "API", href: "https://www.anthropic.com" },
  { name: "Lichess & Chess.com", what: "public game archives for importing", license: "public APIs", href: "https://lichess.org/api" },
  { name: "Next.js, React, Tailwind CSS, Zod", what: "the web app itself", license: "MIT", href: "https://nextjs.org" },
];

export default function AboutPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/" className="text-sm font-semibold text-accent hover:underline">
        ← Back to the board
      </Link>
      <div className="card mt-4 flex flex-col gap-6 p-6 sm:p-8">
        <header>
          <h1 className="flex items-center gap-3 font-display text-2xl font-bold">
            <span className="grid size-10 place-items-center rounded-full border border-gilt/60 bg-card text-2xl text-accent">♞</span>
            MoveSense
          </h1>
          <p className="mt-3 text-ink">
            A chess coach for beginners. Play against Sir Gambit, or import a game you played on Lichess or Chess.com, and get every move
            graded and explained in plain words.
          </p>
        </header>

        <section>
          <h2 className="font-display text-sm font-bold tracking-[0.2em] uppercase">How it stays truthful</h2>
          <p className="mt-2 text-sm text-ink">
            Stockfish, one of the strongest chess engines in the world, runs inside your browser and works out the facts: how good each move
            was, the better move, what happens next. The AI coach (Claude) only puts those facts into words. It never decides on its own which
            moves are good, so it can&apos;t make up chess.
          </p>
        </section>

        <section>
          <h2 className="font-display text-sm font-bold tracking-[0.2em] uppercase">Your data</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink">
            <li>No accounts, no cookies, no tracking.</li>
            <li>
              When the AI coach is on, the facts about your moves (the moves themselves, grades and scores, never anything about you) are sent
              through our server to Anthropic to write the coach&apos;s notes. Turn the AI coach off in the settings and nothing is sent.
            </li>
            <li>When you import games, the username you type is sent to Lichess or Chess.com to fetch your public games.</li>
            <li>Your habit tracker and last-used usernames are stored only in your own browser. Clear them any time.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-sm font-bold tracking-[0.2em] uppercase">Built with</h2>
          <ul className="mt-2 divide-y divide-rule text-sm">
            {CREDITS.map((c) => (
              <li key={c.name} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
                <span>
                  <a href={c.href} target="_blank" rel="noreferrer" className="font-semibold text-accent hover:underline">
                    {c.name}
                  </a>{" "}
                  <span className="text-muted">· {c.what}</span>
                  {c.extra && (
                    <>
                      {" "}
                      <a href={c.extra.href} target="_blank" rel="noreferrer" className="text-xs text-accent hover:underline">
                        ({c.extra.label})
                      </a>
                    </>
                  )}
                </span>
                {c.licenseHref ? (
                  <a href={c.licenseHref} className="text-xs font-semibold text-muted underline-offset-2 hover:underline">
                    {c.license}
                  </a>
                ) : (
                  <span className="text-xs font-semibold text-muted">{c.license}</span>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">
            Stockfish is free software under the GNU General Public License v3; you can get its complete source code from the links above.
          </p>
        </section>
      </div>
    </main>
  );
}
