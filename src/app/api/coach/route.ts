/**
 * /api/coach — the server side of the AI coach. (A Next.js "Route Handler":
 * a file named route.ts under src/app becomes a URL on our server.)
 *
 * WHY THIS RUNS ON THE SERVER
 * Calling Claude needs the secret ANTHROPIC_API_KEY. Code in the browser can
 * be read by anyone, so the key would leak. This file runs only on our
 * server (it reads the key from .env.local / the host's settings); the
 * browser only ever talks to /api/coach.
 *
 * WHAT HAPPENS ON EACH REQUEST (POST, body = the fact sheet from facts.ts)
 *   1. Check the body against CoachFactsSchema (never trust the browser).
 *   2. Build the prompt (prompt.ts) and ask Claude, in STREAMING mode.
 *   3. Pass each piece of text on as it arrives, as Server-Sent Events:
 *      "text" events, then "done" with timing + token counts, or "error".
 *   4. If the browser hangs up (you made another move), request.signal fires
 *      and the SDK stops the Claude request too, so we don't pay for words
 *      nobody will read.
 *
 * THE MODEL: Claude Haiku 5.5 by default (fast and cheap; the facts do the
 * hard part). Override with COACH_MODEL in .env.local. Effort "low": this is
 * a short explanation, not a hard problem, so little thinking is needed.
 */
import Anthropic from "@anthropic-ai/sdk";
import { CoachFactsSchema } from "@/lib/coach/facts";
import { buildUserMessage, COACH_SYSTEM } from "@/lib/coach/prompt";
import { sseEvent } from "@/lib/coach/sse";

const MODEL = process.env.COACH_MODEL ?? "claude-haiku-5-5";

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: "The coach isn't set up: ANTHROPIC_API_KEY is missing on the server." }, { status: 500 });
  }

  const parsed = CoachFactsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Invalid fact sheet." }, { status: 400 });
  }

  const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment
  const started = Date.now();
  const stream = client.messages.stream(
    {
      model: MODEL,
      max_tokens: 1500, // room for brief thinking + a few sentences
      output_config: { effort: "low" },
      system: COACH_SYSTEM,
      messages: [{ role: "user", content: buildUserMessage(parsed.data) }],
    },
    { signal: request.signal }, // browser hung up → stop the Claude request
  );

  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => controller.enqueue(encoder.encode(sseEvent(event, data)));
      let firstTextMs: number | null = null;
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            firstTextMs ??= Date.now() - started; // "time to first token": how long the user waited
            send("text", { text: event.delta.text });
          }
        }
        const message = await stream.finalMessage();
        if (message.stop_reason === "refusal") {
          send("error", { message: "The coach couldn't comment on this move." });
        } else {
          send("done", {
            model: message.model,
            firstTextMs,
            totalMs: Date.now() - started,
            inputTokens: message.usage.input_tokens,
            outputTokens: message.usage.output_tokens,
          });
        }
      } catch (error) {
        if (!request.signal.aborted) send("error", { message: friendlyError(error) });
      } finally {
        try {
          controller.close();
        } catch {
          // already closed because the browser went away
        }
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform", // don't let proxies buffer or cache the stream
      Connection: "keep-alive",
    },
  });
}

/** Turn SDK errors into short messages that are safe to show (no key, no internals). */
function friendlyError(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) return "The coach's API key was rejected. Check ANTHROPIC_API_KEY.";
  if (error instanceof Anthropic.RateLimitError) return "The coach is busy right now. Try again in a moment.";
  if (error instanceof Anthropic.APIError) return `The coach is unavailable (error ${error.status ?? "?"}).`;
  return "The coach is unavailable right now.";
}
