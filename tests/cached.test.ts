import { beforeEach, expect, it, vi } from "vitest";

const listItems = vi.hoisted(() => vi.fn(async () => ({ items: [] })));
const fromCache = vi.hoisted(() => vi.fn());
vi.mock("@/lib/queries", () => ({ listItems, getBest: vi.fn(), getMentions: vi.fn(), getPrices: vi.fn(), getSearchWords: vi.fn(), getLicenses: vi.fn(), getFrameworkCard: vi.fn(), getFrameworks: vi.fn(), getSpotted: vi.fn(), getTagCounts: vi.fn() }));
vi.mock("next/cache", () => ({
  unstable_cache: (load: (...args: unknown[]) => unknown) => (...args: unknown[]) => {
    fromCache(...args);
    return load(...args);
  },
}));
const { listPage } = await import("@/lib/cached");

beforeEach(() => vi.clearAllMocks());

it("caches first pages under one key per set of filters", async () => {
  await listPage({ sort: "new", type: "model" });
  await listPage({ type: "model", sort: "new", q: undefined });
  await listPage({ type: "paper" });
  await listPage({ type: "paper", code: "1" });
  const [first, second, papers, withCode] = fromCache.mock.calls.map((call) => JSON.stringify(call));
  expect(second).toBe(first);
  // Papers with code are a list of their own.
  expect(papers).not.toBe(withCode);
});

it("never caches searches, licenses, computers, visits, topics or later pages", async () => {
  await listPage({ q: "qwen" });
  await listPage({ license: "mit" });
  await listPage({ fits: "rtx-4060" });
  await listPage({ topics: "agents,vision" });
  await listPage({ since: "1766000000000" });
  await listPage({ type: "model" }, "12_abc");
  expect(fromCache).not.toHaveBeenCalled();
  expect(listItems).toHaveBeenLastCalledWith({ type: "model" }, "12_abc");
});
