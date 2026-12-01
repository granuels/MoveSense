/**
 * /api/coach — the server side of the coach's note about your last move.
 * (A Next.js "Route Handler": a file named route.ts under src/app becomes a
 * URL on our server.)
 *
 * WHY THIS RUNS ON THE SERVER
 * Calling Claude needs the secret ANTHROPIC_API_KEY. Code in the browser can
 * be read by anyone, so the key would leak. This runs only on our server;
 * the browser only ever talks to /api/coach.
 *
 * WHAT HAPPENS ON EACH REQUEST (POST, body = the fact sheet from facts.ts)
 *   1. Check the body against CoachFactsSchema (never trust the browser).
 *   2. Build the prompt (prompt.ts).
 *   3. Stream Claude's answer back as Server-Sent Events (stream.server.ts,
 *      shared with /api/chat), stopping if the browser hangs up.
 */
import { CoachFactsSchema } from "@/lib/coach/facts";
import { buildUserMessage, COACH_SYSTEM } from "@/lib/coach/prompt";
import { missingKeyResponse, streamClaude } from "@/lib/coach/stream.server";

export async function POST(request: Request) {
  const notSetUp = missingKeyResponse();
  if (notSetUp) return notSetUp;

  const parsed = CoachFactsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid fact sheet." }, { status: 400 });

  return streamClaude({
    system: COACH_SYSTEM,
    messages: [{ role: "user", content: buildUserMessage(parsed.data) }],
    signal: request.signal,
  });
}
