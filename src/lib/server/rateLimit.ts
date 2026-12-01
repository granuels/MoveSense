/**
 * rateLimit.ts — "how many requests may this visitor make?"
 *
 * WHY: once the site is public, anyone can call /api/coach in a loop, and
 * every call costs us money (Claude) or hits someone else's server
 * (Lichess / Chess.com). So each kind of request gets a budget per visitor
 * (identified by IP address), plus one shared DAILY budget for all AI calls
 * together, so a flood of visitors can't run up a big bill either.
 *
 * HOW (a "sliding window"): for each visitor we keep the times of their
 * recent requests. A new request is allowed if fewer than `limit` of them
 * happened in the last `windowMs`. If not, we say how many seconds until
 * the oldest one drops out of the window (the Retry-After value).
 *
 * LIMITATION (said honestly): the memory lives in ONE server process. On a
 * single server that's exactly right; on serverless hosting (e.g. Vercel)
 * each instance keeps its own counts, so the real limit is a bit looser.
 * For a big launch, swap this for a shared store (Redis / Vercel KV); the
 * `check()` interface wouldn't change.
 *
 * Pure (the clock is passed in), so tests can travel through time.
 * Tested in rateLimit.test.ts.
 */

export type Verdict = { ok: true; remaining: number } | { ok: false; retryAfterSec: number };

export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(
    private limit: number,
    private windowMs: number,
    private now: () => number = Date.now,
  ) {}

  /** Record a request from `key` if it's allowed. */
  check(key: string): Verdict {
    const t = this.now();
    const recent = (this.hits.get(key) ?? []).filter((at) => t - at < this.windowMs);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return { ok: false, retryAfterSec: Math.max(1, Math.ceil((recent[0] + this.windowMs - t) / 1000)) };
    }
    recent.push(t);
    this.hits.set(key, recent);
    // Forget idle visitors now and then, so memory doesn't grow forever.
    if (this.hits.size > 5000) this.sweep(t);
    return { ok: true, remaining: this.limit - recent.length };
  }

  private sweep(t: number) {
    for (const [key, times] of this.hits) {
      if (times.every((at) => t - at >= this.windowMs)) this.hits.delete(key);
    }
  }
}

/** The visitor's IP address as reported by the hosting proxy (or "local"). */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "local";
}
