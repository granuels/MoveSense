import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// Inter: a plain, tight sans-serif typeface (the "editorial minimal" look).
// next/font downloads it at build time and serves it from our own site.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MoveSense",
  description: "AI chess coach grounded in Stockfish",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
