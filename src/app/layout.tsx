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
 */
import type { Metadata } from "next";
import { Cinzel, Inter, Kalam } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const cinzel = Cinzel({ variable: "--font-cinzel", subsets: ["latin"], weight: ["500", "700"] });
const kalam = Kalam({ variable: "--font-kalam", subsets: ["latin"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: "MoveSense",
  description: "AI chess coach grounded in Stockfish",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${cinzel.variable} ${kalam.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
