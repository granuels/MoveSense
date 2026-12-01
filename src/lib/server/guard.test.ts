// Tests for the friendly "try again in …" wording (the guard itself is
// checked against the running server: see docs/LEARNING.md, Phase 7).
import { describe, expect, it } from "vitest";
import { waitText } from "./guard.server";

describe("waitText", () => {
  it("uses seconds for short waits and minutes or hours for long ones", () => {
    expect(waitText(1)).toBe("1 second");
    expect(waitText(45)).toBe("45 seconds");
    expect(waitText(599)).toBe("10 minutes");
    expect(waitText(86_000)).toBe("24 hours");
  });
});
