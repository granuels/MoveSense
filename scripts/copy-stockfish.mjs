/**
 * copy-stockfish.mjs — copies the Stockfish browser engine into /public.
 *
 * WHY: the engine is two files (a .js loader + a .wasm binary) that the
 * BROWSER downloads and runs inside a Web Worker. Files in /public are served
 * as-is at the site root, so /stockfish/stockfish-19-lite-single.js becomes a
 * URL the worker can load. We don't commit these files to git (the .wasm is
 * ~1.8MB of binary); instead this script runs automatically after every
 * `npm install` (the "postinstall" script in package.json), including on the
 * deploy server. The version is pinned by package.json like any dependency.
 * It ALSO runs before every build ("prebuild" in package.json): hosts like
 * Vercel may restore node_modules from a cache and skip the install step,
 * and a deploy without these files would have no chess engine.
 *
 * We copy the "lite, single-threaded" build: small, fast to load, and it runs
 * on any static host without special security headers (the multi-threaded
 * builds need cross-origin isolation headers).
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "node_modules", "stockfish");
const to = join(root, "public", "stockfish");
mkdirSync(to, { recursive: true });

for (const file of ["stockfish-19-lite-single.js", "stockfish-19-lite-single.wasm"]) {
  copyFileSync(join(from, "bin", file), join(to, file));
}
// GPLv3 requires shipping the license text alongside the engine.
copyFileSync(join(from, "Copying.txt"), join(to, "COPYING.txt"));
console.log("Copied Stockfish engine to public/stockfish/");
