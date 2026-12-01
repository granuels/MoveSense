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
 *
 * RELIABILITY
 *   - The SDK retries busy/overloaded answers (429, 5xx) twice by itself,
 *     waiting as the API asks; after that we show a friendly message.
 *   - A 30-second timeout per attempt, so a stuck request can't hang forever.
 *   - max_tokens 4000: Haiku 5.5 always thinks a little before answering,
 *     and thinking counts towards the cap; a low cap could cut a note off.
 *     (Effort "low" keeps the real usage at a few hundred tokens.)
 *
 * METRICS: after every call, one JSON line in the server log:
 *   {"event":"claude_call","route":"coach","ttftMs":512,"totalMs":1890,
 *    "inputTokens":905,"outputTokens":240,"costUsd":0.00021,...}
 * TTFT ("time to first token") is how long the user stared at "thinking…";
 * cost comes from cost.ts. The same numbers go to the browser in "done".
 */
import Anthropic from "@anthropic-ai/sdk";
import { callCostUsd } from "./cost";
import { sseEvent } from "./sse";

const MODEL = process.env.COACH_MODEL ?? "claude-haiku-5-5";

type Options = {
  route: string; // for the log line: "coach", "chat", "report"
  system: string;
  messages: Anthropic.MessageParam[];
  signal: AbortSignal; // the browser's request.signal
};

/** Returns an error Response if the server isn't set up, else null. */
export function missingKeyResponse(): Response | null {
  if (process.env.ANTHROPIC_API_KEY) return null;
  return Response.json({ error: "The coach isn't set up: ANTHROPIC_API_KEY is missing on the server." }, { status: 500 });
}

export function streamClaude({ route, system, messages, signal }: Options): Response {
  // Reads ANTHROPIC_API_KEY from the environment. timeout is in milliseconds.
  const client = new Anthropic({ timeout: 30_000, maxRetries: 2 });
  const started = Date.now();
  const stream = client.messages.stream(
    {
      model: MODEL,
      max_tokens: 4000, // room for brief thinking + a few sentences (see header)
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
          const stats = {
            model: message.model,
            firstTextMs,
            totalMs: Date.now() - started,
            inputTokens: message.usage.input_tokens,
            outputTokens: message.usage.output_tokens,
            costUsd: callCostUsd(MODEL, message.usage.input_tokens, message.usage.output_tokens),
          };
          log({ route, ok: true, stopReason: message.stop_reason, ...stats });
          send("done", stats);
        }
      } catch (error) {
        if (signal.aborted) {
          log({ route, ok: false, cancelled: true, totalMs: Date.now() - started });
        } else {
          log({ route, ok: false, error: error instanceof Anthropic.APIError ? error.status : "network", totalMs: Date.now() - started });
          send("error", { message: friendlyError(error) });
        }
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

/** One JSON line per call: easy to read in a terminal and to search in a hosting dashboard. */
function log(fields: Record<string, unknown>) {
  console.log(JSON.stringify({ event: "claude_call", ...fields }));
}

/** Turn SDK errors into short messages that are safe to show (no key, no internals). */
function friendlyError(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) return "The coach's API key was rejected. Check ANTHROPIC_API_KEY.";
  if (error instanceof Anthropic.RateLimitError || error instanceof Anthropic.OverloadedError) return "The coach is busy right now. Try again in a moment.";
  if (error instanceof Anthropic.APIConnectionTimeoutError) return "The coach took too long to answer. Try again.";
  if (error instanceof Anthropic.APIError) return `The coach is unavailable (error ${error.status ?? "?"}).`;
  return "The coach is unavailable right now.";
}
