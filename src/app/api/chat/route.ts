/**
 * /api/chat — the server side of "Ask the coach".
 *
 * Same shape as /api/coach: check the request with Zod, build the prompt,
 * stream Claude's answer as Server-Sent Events. The request (lib/coach/chat.ts)
 * holds the question, the recent conversation (session memory: Claude itself
 * remembers nothing between requests) and a fact sheet computed by Stockfish
 * and our code, including "what if" checks of any move named in the question.
 */
import { buildChatMessages, CHAT_SYSTEM, ChatRequestSchema } from "@/lib/coach/chat";
import { missingKeyResponse, streamClaude } from "@/lib/coach/stream.server";

export async function POST(request: Request) {
  const notSetUp = missingKeyResponse();
  if (notSetUp) return notSetUp;

  const parsed = ChatRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid question." }, { status: 400 });

  return streamClaude({
    system: CHAT_SYSTEM,
    messages: buildChatMessages(parsed.data),
    signal: request.signal,
  });
}
