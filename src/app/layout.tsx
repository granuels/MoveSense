/**
 * layout.tsx — the HTML shell around every page, and the fonts.
 *
 * THREE TYPEFACES, each with one job:
 *   Inter  – everyday interface text (clear at small sizes)
 *   Cinzel – headings, in the style of Roman inscriptions (the medieval touch)
 *   Kalam  – the coach's note, a friendly handwriting style
 * next/font downloads them at build time and serves them from our own site,
 * and exposes each as a CSS variable that globals.css plugs into Tailwind
 * (font-sans, font-display, font-hand).
 *
 * ALSO ON EVERY PAGE
 *   - EngineStatus: a red banner if Stockfish couldn't start.
 *   - AboutLink: a small "About & credits" link (bottom-right corner on wide
 *     screens, at the very end on phones; hidden on /about itself).
 *   - metadata: the title/description shown in browser tabs, search results
 *     and link previews (Open Graph = how a shared link looks in chat apps).
 */
import type { Metadata } from "next";
import { Cinzel, Inter, Kalam } from "next/font/google";
import { AboutLink } from "@/components/AboutLink";
import { EngineStatus } from "@/components/EngineStatus";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const cinzel = Cinzel({ variable: "--font-cinzel", subsets: ["latin"], weight: ["500", "700"] });
const kalam = Kalam({ variable: "--font-kalam", subsets: ["latin"], weight: ["400", "700"] });

const DESCRIPTION = "Play chess and get coached in plain words. Stockfish grades every move; an AI coach explains it. Import your Lichess or Chess.com games for a full review.";

export const metadata: Metadata = {
  title: "MoveSense · AI chess coach",
  description: DESCRIPTION,
  applicationName: "MoveSense",
  openGraph: { title: "MoveSense · AI chess coach", description: DESCRIPTION, type: "website" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${cinzel.variable} ${kalam.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <EngineStatus />
        {children}
        <AboutLink />
      </body>
    </html>
  );
}
