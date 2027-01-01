import { describe, expect, it } from "vitest";
import { costPath, DEFAULT_ANSWERS, examples, findCheaper, JOBS, modelGroups, monthlyCost, parseCost } from "@/lib/cost";
import type { PriceRow } from "@/lib/prices";

const [chat, coding] = JOBS;
const row = (name: string, price: number, score?: number, more: Partial<PriceRow> = {}): PriceRow => ({
  key: name, name, maker: "Maker", input: price, output: price, context: 1, releasedAt: "2026-12-01T00:00:00Z", open: false, score, codingScore: score, votes: 5_000, ...more,
});

describe("cost checker", () => {
  it("adds up what goes in and what comes out", () => {
    // 1,000 answers of 300 + 500 tokens at $5 and $30 a million: $1.50 + $15.
    expect(monthlyCost({ input: 5, output: 30 }, 1_000, chat)).toBeCloseTo(16.5);
  });
  it("suggests the cheapest as good, the cheapest close one and one from the same company", () => {
    const rows = [row("Mine", 10, 1500), row("Equal", 2, 1485, { maker: "Other" }), row("Lower", 1, 1455, { maker: "Other" }), row("Sister", 4, 1510),
      row("Too weak", 0.1, 1449), row("Few votes", 0.1, 1500, { votes: 500 }), row("Hardly cheaper", 9.5, 1500), row("Unknown", 0.01)];
    const result = findCheaper(rows, { model: "Mine", answers: 1_000, job: chat })!;
    expect(result.options.map(({ kind, row: { name } }) => [kind, name])).toEqual([["same", "Equal"], ["cheapest", "Lower"], ["maker", "Sister"]]);
    expect(result.options[0]).toMatchObject({ share: 0.8 });
    expect(result.options[0]!.saving).toBeCloseTo(result.cost * 0.8);
  });
  it("names a model once, and says so when nothing is cheaper", () => {
    const rows = [row("Mine", 10, 1500), row("Best", 1, 1500)];
    expect(findCheaper(rows, { model: "Mine", answers: 1, job: chat })!.options).toHaveLength(1);
    expect(findCheaper(rows, { model: "Best", answers: 1, job: chat })!.options).toEqual([]);
  });
  it("uses the coding score for coding", () => {
    const rows = [row("Mine", 10, 1500), row("Talker", 1, 1500, { codingScore: 1300 })];
    expect(findCheaper(rows, { model: "Mine", answers: 1, job: coding })!.options).toEqual([]);
  });
  it("gives nothing for a model without a score or one it doesn't know", () => {
    const rows = [row("Untested", 1)];
    for (const model of ["Untested", "nope", undefined]) expect(findCheaper(rows, { model, answers: 1, job: chat })).toBeNull();
  });
  it("reads the address, and repairs what makes no sense", () => {
    expect(parseCost({ m: "a/b", n: "2500", for: "coding" })).toEqual({ model: "a/b", answers: 2_500, job: coding });
    for (const n of ["-5", "abc", "", "0", undefined]) expect(parseCost({ n, for: "x" })).toEqual({ model: undefined, answers: DEFAULT_ANSWERS, job: chat });
    expect(parseCost({ n: "1e99" }).answers).toBe(1_000_000_000);
    const path = costPath("openai/gpt-5.5", 700, coding);
    expect(parseCost(Object.fromEntries(new URL(path, "https://x.test").searchParams))).toEqual({ model: "openai/gpt-5.5", answers: 700, job: coding });
  });
  it("lists rated models by company, whatever its capitals", () => {
    const groups = modelGroups([row("b", 1, 1400, { maker: "qwen" }), row("a", 1, 1400, { maker: "Qwen" }), row("c", 1, 1400, { maker: "Alpha" }), row("d", 1)]);
    expect(groups.map(({ maker, rows }) => [maker, rows.map(({ name }) => name)])).toEqual([["Alpha", ["c"]], ["Qwen", ["a", "b"]]]);
  });
  it("shows at most two examples for each company, and no tiny bills", () => {
    const rows = [row("Popular", 10, 1500, { votes: 9_000 }), row("Also", 10, 1500, { votes: 8_000 }), row("Third", 10, 1500), row("Small", 2, 1500, { maker: "New", votes: 9_999 }), row("Cheap", 1, 1500, { maker: "Other" })];
    expect(examples(rows).map(({ row: { name }, option }) => [name, option.row.name])).toEqual([["Popular", "Cheap"], ["Also", "Cheap"]]);
  });
});
