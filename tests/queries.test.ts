import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { axis } from "@/lib/chart";
import { connectDb, disconnectDb } from "@/lib/db";
import { formatTimeIst } from "@/lib/display";
import { parseFilters, withFilters } from "@/lib/filters";
import { ensureIndexes, IngestRun, Item, MetricSnapshot } from "@/lib/models";
import { getHistory, getHome, getItem, getLastUpdated, getRelated, getTagCounts, listItems } from "@/lib/queries";
import { topicsFor } from "@/lib/topics";
import { buildSample } from "@/scripts/build-sample";

let server: MongoMemoryServer;
beforeAll(async () => {
  server = await MongoMemoryServer.create();
  await connectDb(server.getUri("test"));
  await ensureIndexes();
  const { items, snapshots } = buildSample();
  await Item.insertMany(items);
  await MetricSnapshot.insertMany(snapshots);
});
afterAll(async () => {
  await disconnectDb();
  await server?.stop();
});

const titles = async (params: object) => (await listItems(parseFilters(params))).items.map((i) => i.title);

describe("listItems", () => {
  it("pages through everything once, also when scores are equal", async () => {
    await Item.updateMany({ type: "repo" }, { "trend.score": 12.5 });
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await listItems({}, cursor, 7);
      seen.push(...page.items.map((i) => i.id));
      cursor = page.next;
    } while (cursor);
    expect(seen).toHaveLength(30);
    expect(new Set(seen).size).toBe(30);
  });
  it("filters by type, tag, license and window", async () => {
    expect(await titles({ type: "paper", tag: "rag" })).toEqual(["Retrieval That Knows When to Stop"]);
    expect(await titles({ license: "gpl-3.0" })).toEqual(["live-captions"]);
    const open = await listItems({ open: "1" });
    expect(open.items.every((i) => i.tags.includes("open-weights"))).toBe(true);
    const recent = await titles({ type: "model", window: "7d" });
    expect(recent).toContain("AskFirst-7B");
    expect(recent).not.toContain("Compact-Embed-v2");
  });
  it("searches parts of names, descriptions and owners, and survives odd input", async () => {
    expect((await titles({ q: "rout" })).sort()).toEqual(["Router-1B", "Router-8B-Instruct", "Sparse Routing for Long-Context Language Models", "router"]);
    expect(await titles({ q: "offline captions" })).toEqual(["live-captions"]);
    expect(await titles({ q: "voxfield" })).toHaveLength(3);
    for (const q of ['"', "(.*", "\\", "$where", "zzzz"]) expect(await titles({ q })).toEqual([]);
  });
  it("ignores a broken cursor", async () => {
    expect((await listItems({}, "nonsense", 3)).items).toHaveLength(3);
  });
});

describe("pages", () => {
  it("builds the home page without repeating items", async () => {
    const { top, newThisWeek } = await getHome();
    expect(top.map((g) => g.items.length)).toEqual([6, 6, 6]);
    const ids = [...top.flatMap((g) => g.items), ...newThisWeek].map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("reports the last collection that worked, in Indian time", async () => {
    const [good, failed] = [new Date("2026-12-23T08:35:00Z"), new Date("2026-12-23T12:35:00Z")];
    await IngestRun.create([
      { source: "arxiv", startedAt: good, finishedAt: good },
      { source: "arxiv", startedAt: failed, finishedAt: failed, error: "down" },
      { source: "arxiv", startedAt: failed },
    ]);
    expect(await getLastUpdated()).toEqual(good);
    expect(formatTimeIst(good, failed)).toBe("14:05 IST");
    expect(formatTimeIst(good, new Date("2026-12-26T12:35:00Z"))).toBe("23 Dec, 14:05 IST");
  });
  it("finds related items: linked first, never itself", async () => {
    const item = (await getItem("model", "sample-northlight-router-8b-instruct"))!;
    const { linked, similar } = await getRelated(item);
    expect(linked.map((i) => i.type)).toEqual(["paper", "model", "repo"].sort((a, b) => Number(b === "paper") - Number(a === "paper")));
    expect([...linked, ...similar].map((i) => i.id)).not.toContain(String(item._id));
  });
  it("hides hidden items and wrong types", async () => {
    await Item.updateOne({ title: "Guard-Mini" }, { status: "hidden" });
    expect(await getItem("model", "sample-harbor-guard-mini")).toBeNull();
    expect(await titles({ q: "Guard-Mini" })).toEqual([]);
    expect(await getItem("paper", "sample-northlight-router-8b-instruct")).toBeNull();
  });
  it("returns one point per day, oldest first", async () => {
    const item = (await getItem("repo", "sample-stacks-ragkit-repo"))!;
    const history = await getHistory(item);
    expect(history.length).toBeGreaterThan(25);
    expect(new Set(history.map((p) => p.date)).size).toBe(history.length);
    expect(history.at(-1)!.value).toBe(item.metrics?.stars);
    expect(history.at(-1)!.value).toBeGreaterThan(history[0]!.value);
  });
  it("counts tags", async () => {
    expect((await getTagCounts()).find((t) => t.tag === "robotics")?.count).toBe(2);
  });
});

describe("filters in the URL", () => {
  it("keeps what is valid and drops the rest", () => {
    expect(parseFilters({ type: "model", tag: "nope", window: ["7d", "24h"], open: "yes", license: "a b", q: "  hi " }))
      .toEqual({ type: "model", window: "7d", q: "hi" });
    expect(parseFilters(null)).toEqual({});
    expect(parseFilters({ q: { $gt: "" } })).toEqual({});
  });
  it("writes them back", () => {
    expect(withFilters("/trending", { q: "a b", type: "repo" }, "5_x")).toBe("/trending?q=a+b&type=repo&cursor=5_x");
    expect(withFilters("/models", {})).toBe("/models");
  });
});

describe("topicsFor", () => {
  const base = { type: "paper" as const, title: "", description: "", tags: [] };
  it.each([
    [{ ...base, title: "ChartBench: A Benchmark for Vision-Language Models" }, ["benchmark", "multimodal", "llm"]],
    [{ ...base, title: "Better Retrieval-Augmented Generation", tags: ["cs.CL"] }, ["rag"]],
    [{ ...base, type: "repo" as const, title: "x", tags: ["ai-agent", "mcp"] }, ["agents", "tooling"]],
    [{ ...base, type: "model" as const, title: "x", license: "mit", pipelineTag: "text-to-speech" }, ["open-weights", "audio"]],
    [{ ...base, type: "model" as const, title: "x", license: "other", pipelineTag: "text-generation" }, ["llm"]],
    [{ ...base, title: "Sorting numbers quickly", description: "We drag and fragment storage." }, []],
  ])("%#", (item, expected) => {
    expect(topicsFor(item)).toEqual(expected);
  });
});

describe("axis", () => {
  it.each([
    [[3, 97], { min: 0, max: 100, ticks: [0, 50, 100] }],
    [[40, 40], { min: 40, max: 41, ticks: [40, 41] }],
    [[1000, 1250], { min: 1000, max: 1300, ticks: [1000, 1100, 1200, 1300] }],
  ])("%j", (values, expected) => {
    expect(axis(values)).toEqual(expected);
  });
});
