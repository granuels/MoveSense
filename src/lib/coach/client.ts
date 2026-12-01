/**
 * client.ts — the browser side of talking to /api/coach.
 *
 * streamCoach(facts, { signal, onText }) POSTs the fact sheet, then reads the
 * Server-Sent Events reply piece by piece (sse.ts), calling onText with the
 * growing explanation so the screen can show it word by word.
 *
 * CANCELLING: the caller passes an AbortSignal (from an AbortController).
 * Aborting stops reading AND closes the connection; the server notices and
 * stops the Claude request too. The hook uses this when you make another move
 * before the explanation finishes.
 *
 * No React here: plain async code, so the hook stays small.
 */
import type { CoachFacts } from "./facts";
import { createSseParser } from "./sse";

export type CoachStats = { model: string; firstTextMs: number | null; totalMs: number; inputTokens: number; outputTokens: number };

export async function streamCoach(
  facts: CoachFacts,
  { signal, onText }: { signal: AbortSignal; onText: (fullText: string) => void },
): Promise<CoachStats | null> {
  const response = await fetch("/api/coach", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(facts),
    signal,
  });
  if (!response.ok || !response.body) {
    // Errors before streaming starts come back as JSON: { error: "…" }.
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? `The coach is unavailable (error ${response.status}).`);
  }

  let text = "";
  let stats: CoachStats | null = null;
  let failure: string | null = null;
  const parser = createSseParser(({ event, data }) => {
    const payload = JSON.parse(data);
    if (event === "text") {
      text += payload.text;
      onText(text);
    } else if (event === "done") stats = payload;
    else if (event === "error") failure = payload.message;
  });

  // Read the body as it arrives; TextDecoder turns bytes into text
  // (stream: true keeps multi-byte characters split across chunks intact).
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parser.push(decoder.decode(value, { stream: true }));
  }
  if (failure) throw new Error(failure);
  return stats;
}
