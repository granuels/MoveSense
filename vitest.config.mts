// vitest.config.ts — settings for the test runner.
// Teaches Vitest the "@/…" import shortcut (already known to TypeScript and
// Next.js via tsconfig.json), so `@/lib/engine/uci` means `src/lib/engine/uci`.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
