// Tests for sse.ts: events must come out whole, however the network splits the bytes.
import { describe, expect, it } from "vitest";
import { createSseParser, sseEvent, type SseEvent } from "./sse";

function collect() {
  const events: SseEvent[] = [];
  return { events, parser: createSseParser((e) => events.push(e)) };
}

describe("SSE parser", () => {
  it("round-trips events written by sseEvent", () => {
    const { events, parser } = collect();
    parser.push(sseEvent("text", { text: "Hi" }) + sseEvent("done", { ok: true }));
    expect(events).toEqual([
      { event: "text", data: '{"text":"Hi"}' },
      { event: "done", data: '{"ok":true}' },
    ]);
  });

  it("waits for the rest of an event that arrives in pieces", () => {
    const { events, parser } = collect();
    const whole = sseEvent("text", { text: "Your bishop" });
    parser.push(whole.slice(0, 9));
    parser.push(whole.slice(9, 20));
    expect(events).toEqual([]); // not complete yet
    parser.push(whole.slice(20));
    expect(events).toEqual([{ event: "text", data: '{"text":"Your bishop"}' }]);
  });

  it("handles Windows line endings and the default event name", () => {
    const { events, parser } = collect();
    parser.push("data: hello\r\n\r\n");
    expect(events).toEqual([{ event: "message", data: "hello" }]);
  });
});
