/**
 * stream.server.ts — calls Claude and streams the answer to the browser as
 * Server-Sent Events. SERVER ONLY (it uses the secret API key).
 *
 * Shared by both AI routes (/api/coach and /api/chat) so the streaming,
 * cancelling and error handling live in one place:
 *   - "text" events as Claude writes, then "done" (timing + token counts)
 *     or "error" (a short message that's safe to show),
 *   - if the browser hangs up, `signal` fires and the Claude request stops,
 *     so we don't pay for words nobody will read.
 *
 * MODEL: Claude Haiku 5.5 by default (fast and cheap; the facts do the hard
 * part). Override with COACH_MODEL in .env.local. Effort "low": short,
 * fact-based answers don't need deep thinking.
 */
import Anthropic from "@anthropic-ai/sdk";
import { sseEvent } from "./sse";

const MODEL = process.env.COACH_MODEL ?? "claude-haiku-5-5";

type Options = {
  system: string;
  messages: Anthropic.MessageParam[];
  signal: AbortSignal; // the browser's request.signal
};

/** Returns an error Response if the server isn't set up, else null. */
export function missingKeyResponse(): Response | null {
  if (process.env.ANTHROPIC_API_KEY) return null;
  return Response.json({ error: "The coach isn't set up: ANTHROPIC_API_KEY is missing on the server." }, { status: 500 });
}

export function streamClaude({ system, messages, signal }: Options): Response {
  const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment
  const started = Date.now();
  const stream = client.messages.stream(
    {
      model: MODEL,
      max_tokens: 1500, // room for brief thinking + a few sentences
      output_config: { effort: "low" },
      system,
      messages,
    },
    { signal }, // browser hung up → stop the Claude request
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
          send("error", { message: "The coach couldn't answer that one." });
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
        if (!signal.aborted) send("error", { message: friendlyError(error) });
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
