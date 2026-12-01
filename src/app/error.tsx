/**
 * error.tsx — what you see if a page crashes (a Next.js "error boundary").
 *
 * Without it, a bug in any component would leave a blank white page. With
 * it, Next.js shows this friendly card instead, and `retry` (from Next.js)
 * tries to render the page again. The error is also logged to the browser
 * console, so it can be found while debugging.
 * Error boundaries must be Client Components, hence "use client".
 */
"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid flex-1 place-items-center px-4 py-16">
      <div className="card max-w-md p-8 text-center">
        <p className="font-display text-4xl text-gilt">♞</p>
        <h1 className="mt-2 font-display text-xl font-bold">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted">The page hit an unexpected problem. Your game wasn&apos;t sent anywhere; trying again usually fixes it.</p>
        <div className="mt-5 flex justify-center gap-3">
          <button onClick={() => retry()} className="rounded-md bg-accent px-4 py-1.5 text-sm font-semibold text-white transition hover:brightness-110">
            Try again
          </button>
          <Link href="/" className="rounded-md border border-gilt/50 bg-card px-4 py-1.5 text-sm font-semibold text-accent transition hover:bg-wash">
            Back to the board
          </Link>
        </div>
      </div>
    </main>
  );
}
