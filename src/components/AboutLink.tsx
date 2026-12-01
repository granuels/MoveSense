/**
 * AboutLink.tsx — the small "About & credits" link on every page.
 *
 * Wide screens: pinned to the bottom-right corner (the board pages fill the
 * screen exactly, and that corner is spare margin). Phones: at the end of
 * the page. Hidden on /about itself, where it would only cover the text.
 * A client component because it needs the current address (usePathname).
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AboutLink() {
  if (usePathname() === "/about") return null;
  return (
    <footer className="px-4 pb-4 text-center text-xs text-muted lg:fixed lg:right-5 lg:bottom-1 lg:p-0">
      <Link href="/about" className="hover:text-accent hover:underline">
        About &amp; credits
      </Link>
    </footer>
  );
}
