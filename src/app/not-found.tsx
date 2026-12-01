/**
 * not-found.tsx — the page for addresses that don't exist (HTTP 404),
 * in the app's own style instead of Next.js's plain default.
 */
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid flex-1 place-items-center px-4 py-16">
      <div className="card max-w-md p-8 text-center">
        <p className="font-display text-4xl text-gilt">♞</p>
        <h1 className="mt-2 font-display text-xl font-bold">This square is empty</h1>
        <p className="mt-2 text-sm text-muted">There&apos;s no page at this address.</p>
        <div className="mt-5 flex justify-center gap-3">
          <Link href="/" className="rounded-md bg-accent px-4 py-1.5 text-sm font-semibold text-white transition hover:brightness-110">
            Play
          </Link>
          <Link href="/review" className="rounded-md border border-gilt/50 bg-card px-4 py-1.5 text-sm font-semibold text-accent transition hover:bg-wash">
            Import &amp; Review
          </Link>
        </div>
      </div>
    </main>
  );
}
