// Tests for the sliding-window rate limiter (with a fake clock).
import { describe, expect, it } from "vitest";
import { clientIp, RateLimiter } from "./rateLimit";

function clock(start = 0) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe("RateLimiter", () => {
  it("allows `limit` requests per window, then says how long to wait", () => {
    const c = clock();
    const limiter = new RateLimiter(3, 60_000, c.now);
    expect(limiter.check("a")).toEqual({ ok: true, remaining: 2 });
    c.advance(10_000);
    limiter.check("a");
    limiter.check("a");
    expect(limiter.check("a")).toEqual({ ok: false, retryAfterSec: 50 }); // first request leaves the window in 50 s
  });

  it("lets requests through again once old ones leave the window", () => {
    const c = clock();
    const limiter = new RateLimiter(2, 1_000, c.now);
    limiter.check("a");
    limiter.check("a");
    expect(limiter.check("a").ok).toBe(false);
    c.advance(1_000);
    expect(limiter.check("a").ok).toBe(true);
  });

  it("counts each visitor separately, and refused requests don't count", () => {
    const c = clock();
    const limiter = new RateLimiter(1, 1_000, c.now);
    expect(limiter.check("a").ok).toBe(true);
    expect(limiter.check("b").ok).toBe(true);
    for (let i = 0; i < 5; i++) limiter.check("a"); // refused
    c.advance(1_000);
    expect(limiter.check("a").ok).toBe(true);
  });
});

describe("clientIp", () => {
  it("uses the first x-forwarded-for address, then x-real-ip, then 'local'", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIp(new Headers())).toBe("local");
  });
});
