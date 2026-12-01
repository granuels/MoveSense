/**
 * /api/report — the post-game report for an imported (or played) game.
 *
 * Same recipe as /api/coach and /api/chat:
 *   1. check the fact sheet with ReportFactsSchema (never trust the browser),
 *   2. build the prompt (lib/coach/report.ts),
 *   3. stream Claude's answer back as Server-Sent Events (stream.server.ts),
 *      stopping if the browser hangs up.
 * The browser computes the facts (it runs Stockfish); this route only
 * turns them into words, so the API key never leaves the server.
 */
import { buildReportMessage, REPORT_SYSTEM, ReportFactsSchema } from "@/lib/coach/report";
import { missingKeyResponse, streamClaude } from "@/lib/coach/stream.server";

export async function POST(request: Request) {
  const notSetUp = missingKeyResponse();
  if (notSetUp) return notSetUp;

  const parsed = ReportFactsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid game report facts." }, { status: 400 });

  return streamClaude({
    system: REPORT_SYSTEM,
    messages: [{ role: "user", content: buildReportMessage(parsed.data) }],
    signal: request.signal,
  });
}
