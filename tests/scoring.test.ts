import { describe, expect, it } from "vitest";
import { DAY_MS } from "@/lib/constants";
import { growth, rawScore, scaleByType } from "@/lib/scoring";

const now = new Date("2026-06-15T00:00:00Z");
const ago = (days: number) => new Date(now.getTime() - days * DAY_MS);

describe("size in the score", () => {
  const score = (delta24h: number, total: number) => rawScore({ delta24h, delta7d: delta24h, publishedAt: ago(60), now, total });
  it("orders items without growth, but never beats growth", () => {
    expect(score(0, 57_000)).toBeGreaterThan(score(0, 1_100));
    expect(score(1, 10)).toBeGreaterThan(score(0, 500_000));
  });
});

describe("growth", () => {
  const windowStart = ago(1);
  it("compares with the baseline", () => {
    expect(growth({ current: 120, baseline: 100, publishedAt: ago(90), windowStart })).toBe(20);
  });
  it("is zero, not the total, for an old item seen for the first time", () => {
    expect(growth({ current: 90_000, publishedAt: ago(90), windowStart })).toBe(0);
  });
  it("counts from zero for an item published inside the window", () => {
    expect(growth({ current: 40, baseline: 30, publishedAt: ago(0.5), windowStart })).toBe(40);
  });
});

describe("rawScore", () => {
  const score = (delta24h: number, delta7d: number, age = 60) => rawScore({ delta24h, delta7d, publishedAt: ago(age), now });
  it("rewards recent growth most", () => {
    expect(score(100, 100)).toBeGreaterThan(score(0, 100));
    expect(score(0, 100)).toBeGreaterThan(score(0, 10));
  });
  it("boosts new items a little, but less than real growth", () => {
    expect(score(0, 0, 1)).toBeGreaterThan(score(0, 0, 10));
    expect(score(0, 0, 0)).toBeLessThan(score(5, 5));
  });
  it("treats shrinking as no growth", () => {
    expect(score(-50, -500)).toBe(0);
  });
});

describe("scaleByType", () => {
  it("scales each type to 100 and handles all zeros", () => {
    const scores = scaleByType([
      { type: "paper", raw: 2 }, { type: "paper", raw: 1 }, { type: "repo", raw: 8 }, { type: "model", raw: 0 },
    ]).map((i) => i.score);
    expect(scores).toEqual([100, 50, 100, 0]);
  });
});
