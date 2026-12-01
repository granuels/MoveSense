/**
 * guard.server.ts — the checks every API route runs BEFORE doing real work.
 * SERVER ONLY.
 *
 *   const { response, body } = await guard(request, "chat");
 *   if (response) return response; // 413 / 429 / 400, already a friendly JSON error
 *
 * 1. Per-visitor rate limit (see rateLimit.ts), different per route:
 *      coach   60 per 10 min  (one note per move you play)
 *      chat    20 per 10 min
 *      report   6 per 10 min
 *      import  15 per 10 min  (protects Lichess / Chess.com from us)
 * 2. A shared daily budget for ALL AI calls (MAX_AI_REQUESTS_PER_DAY,
 *    default 3000): a cap on the worst-case bill however many people visit.
 *    At Haiku 5.5 prices a call costs about $0.0002–0.001, so 3000 calls is
 *    roughly $1–3 a day.
 * 3. Body size: requests bigger than 32 KB are refused before parsing
 *    (our biggest real request, a chat with history, is ~6 KB).
 * 4. JSON parsing: a body that isn't JSON becomes a 400 here.
 *
 * Refusals return 429 with a Retry-After header, the standard way to say
 * "slow down, try again in N seconds".
 *
 * WHO IS "A VISITOR": the IP address from the x-forwarded-for header. On
 * hosts like Vercel the platform sets that header itself, so it can be
 * trusted; on a bare server without a proxy in front, a visitor could fake
 * it. The daily budget (2.) doesn't depend on it, so the bill stays capped.
 */
import { clientIp, RateLimiter } from "./rateLimit";

const MINUTE = 60_000;
export type RouteKind = "coach" | "chat" | "report" | "import";

const LIMITS: Record<RouteKind, RateLimiter> = {
  coach: new RateLimiter(60, 10 * MINUTE),
  chat: new RateLimiter(20, 10 * MINUTE),
  report: new RateLimiter(6, 10 * MINUTE),
  import: new RateLimiter(15, 10 * MINUTE),
};
const dailyAiBudget = new RateLimiter(Number(process.env.MAX_AI_REQUESTS_PER_DAY) || 3000, 24 * 60 * MINUTE);

export const MAX_BODY_BYTES = 32 * 1024;

const MESSAGES: Record<RouteKind, string> = {
  coach: "The coach needs a short break",
  chat: "You've asked a lot of questions in a short time",
  report: "That's a lot of reports in a short time",
  import: "That's a lot of game look-ups in a short time",
};

/** 45 → "45 seconds", 599 → "10 minutes". */
export function waitText(sec: number): string {
  if (sec < 90) return `${sec} second${sec === 1 ? "" : "s"}`;
  const min = Math.ceil(sec / 60);
  return min < 90 ? `${min} minutes` : `${Math.ceil(min / 60)} hours`;
}

function tooMany(message: string, retryAfterSec: number): Response {
  return Response.json({ error: `${message}. Try again in ${waitText(retryAfterSec)}.` }, { status: 429, headers: { "Retry-After": String(retryAfterSec) } });
}

type Guarded = { response: Response; body?: undefined } | { response: null; body: unknown };

/**
 * Rate-limit the request and (for POST) read its JSON body safely.
 * GET routes get `body: undefined`.
 */
export async function guard(request: Request, kind: RouteKind): Promise<Guarded> {
  const ip = clientIp(request.headers);
  const visitor = LIMITS[kind].check(ip);
  if (!visitor.ok) return { response: tooMany(MESSAGES[kind], visitor.retryAfterSec) };
  if (kind !== "import") {
    const daily = dailyAiBudget.check("everyone");
    if (!daily.ok) return { response: Response.json({ error: "The coach has reached today's limit. Please come back tomorrow!" }, { status: 429, headers: { "Retry-After": String(daily.retryAfterSec) } }) };
  }

  if (request.method !== "POST") return { response: null, body: undefined };

  // Refuse huge bodies early (the header can lie, so the text is checked too).
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return { response: Response.json({ error: "Request too large." }, { status: 413 }) };
  const text = await request.text().catch(() => "");
  if (text.length > MAX_BODY_BYTES) return { response: Response.json({ error: "Request too large." }, { status: 413 }) };
  try {
    return { response: null, body: JSON.parse(text) };
  } catch {
    return { response: Response.json({ error: "The request wasn't valid JSON." }, { status: 400 }) };
  }
}
