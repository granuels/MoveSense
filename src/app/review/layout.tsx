/**
 * review/layout.tsx — only here to give the /review page its own browser-tab
 * title. (The page itself is a client component, and Next.js only reads
 * `metadata` from server files like this one.)
 */
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Import & review a game · MoveSense",
  description: "Import a game from Lichess, Chess.com or a PGN and get a move-by-move review.",
};

export default function ReviewLayout({ children }: { children: React.ReactNode }) {
  return children;
}
