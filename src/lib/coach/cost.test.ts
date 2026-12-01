// Tests for the per-call cost estimate.
import { describe, expect, it } from "vitest";
import { callCostUsd } from "./cost";

describe("callCostUsd", () => {
  it("prices Haiku 5.5 at $0.10 in / $0.50 out per million tokens", () => {
    // A typical coach note: ~900 tokens in, ~250 out.
    expect(callCostUsd("claude-haiku-5-5", 900, 250)).toBeCloseTo(0.000215, 7);
    expect(callCostUsd("claude-haiku-5-5", 1_000_000, 0)).toBeCloseTo(0.1, 9);
  });

  it("returns null for a model it doesn't know the price of", () => {
    expect(callCostUsd("some-future-model", 100, 100)).toBeNull();
  });
});
