/**
 * cost.ts — what one Claude call cost, from its token counts.
 *
 * Claude is billed per token: "input" (what we send: instructions + facts)
 * and "output" (what it writes, including its brief thinking). Prices are
 * per MILLION tokens, from Anthropic's price list (cached 2026-11):
 *   Claude Haiku 5.5   $0.10 in / $0.50 out   (prompts up to 100K tokens)
 * Used for the server's log line after every call (stream.server.ts), so we
 * can see what the coach really costs. Unknown models → null (no guessing).
 *
 * Pure. Tested in cost.test.ts.
 */

const PRICES_PER_MTOK: Record<string, { input: number; output: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-opus-5-5": { input: 4, output: 20 },
};

/** US dollars for one call, or null if the model's price isn't known. */
export function callCostUsd(model: string, inputTokens: number, outputTokens: number): number | null {
  const price = PRICES_PER_MTOK[model];
  if (!price) return null;
  const usd = (inputTokens * price.input + outputTokens * price.output) / 1_000_000;
  return Math.round(usd * 1e7) / 1e7; // 7 decimals: hundredths of a cent, without float noise
}
