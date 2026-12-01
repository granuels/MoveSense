/**
 * /api/report — the post-game report for an imported (or played) game.
 *
 * Same recipe as /api/coach and /api/chat:
 *   0. guard(): rate limit + body size (lib/server/guard.server.ts),
 *   1. check the fact sheet with ReportFactsSchema (never trust the browser),
 *   2. build the prompt (lib/coach/report.ts),
 *   3. stream Claude's answer back as Server-Sent Events (stream.server.ts),
 *      stopping if the browser hangs up.
 * The browser computes the facts (it runs Stockfish); this route only
 * turns them into words, so the API key never leaves the server.
 */
import { buildReportMessage, REPORT_SYSTEM, ReportFactsSchema } from "@/lib/coach/report";
import { missingKeyResponse, streamClaude } from "@/lib/coach/stream.server";
import { guard } from "@/lib/server/guard.server";

export async function POST(request: Request) {
  const notSetUp = missingKeyResponse();
  if (notSetUp) return notSetUp;

  const { response, body } = await guard(request, "report");
  if (response) return response;
  const parsed = ReportFactsSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid game report facts." }, { status: 400 });

  return streamClaude({
    route: "report",
    system: REPORT_SYSTEM,
    messages: [{ role: "user", content: buildReportMessage(parsed.data) }],
    signal: request.signal,
  });
}
