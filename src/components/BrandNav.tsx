/**
 * BrandNav.tsx — the small row at the top of a column: the ♞ logo and two
 * tabs, "Play" (/) and "Import & Review" (/review). The second tab says
 * "Import" on purpose: the page is for games you played ELSEWHERE.
 * Anything passed as children (e.g. the phone-only Settings button) sits
 * at the right end.
 *
 * <Link> (from next/link) switches pages WITHOUT reloading the whole site,
 * and usePathname() tells us which page we're on, to highlight its tab.
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const TABS = [
  { href: "/", label: "Play" },
  { href: "/review", label: "Import & Review" },
];

export function BrandNav({ children }: { children?: ReactNode }) {
  const path = usePathname();
  return (
    <div className="relative z-20 flex items-center gap-3 [grid-area:brand]">
      <h1 title="MoveSense" className="grid size-10 shrink-0 place-items-center rounded-full border border-gilt/60 bg-card text-2xl text-accent shadow-sm">
        <span aria-hidden>♞</span>
        <span className="sr-only">MoveSense</span>
      </h1>
      <nav className="flex overflow-hidden rounded-md border border-gilt/50 bg-card text-sm shadow-sm">
        {TABS.map((t) => {
          const active = path === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={`px-3 py-1 font-semibold whitespace-nowrap transition ${active ? "bg-accent text-white" : "text-muted hover:bg-wash hover:text-ink"}`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
      <div className="ml-auto">{children}</div>
    </div>
  );
}
