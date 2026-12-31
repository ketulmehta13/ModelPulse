import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { arxiv, parseFeed } from "@/ingest/adapters/arxiv";
import { github } from "@/ingest/adapters/github";
import { huggingfaceModels } from "@/ingest/adapters/huggingface-models";
import { huggingfacePapers } from "@/ingest/adapters/huggingface-papers";
import { runPipeline } from "@/ingest/pipeline";
import { fillSizes } from "@/ingest/size";
import type { Adapter } from "@/ingest/types";
import { DAY_MS, type ItemType } from "@/lib/constants";
import { connectDb, disconnectDb } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { recordHistory } from "@/ingest/history";
import { getHistory } from "@/lib/queries";
import { DailyHistory, ensureIndexes, IngestRun, Item, MetricSnapshot } from "@/lib/models";
import { repo } from "./fixtures/github";
import { labelled, unlabelled } from "./fixtures/hf-models";
import { arxivFeed, dailyPaper } from "./fixtures/papers";

// The look-alike check reads READMEs from the internet.
vi.mock("@/ingest/relevance", async (original) => ({ ...(await original<object>()), rawReadme: async () => "" }));

let server: MongoMemoryServer;
const day = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * DAY_MS);
const returning = (...raw: unknown[]): Adapter => ({ ...huggingfaceModels, collect: async () => raw });
const failing: Adapter = { ...huggingfaceModels, collect: async () => { throw new Error("source is down"); } };

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  await connectDb(server.getUri("test"));
  await ensureIndexes();
});
beforeEach(async () => {
  // These tests must never ask the real sources: refused at once, without another try.
  vi.stubGlobal("fetch", async () => new Response("", { status: 403 }));
  vi.spyOn(console, "warn").mockImplementation(() => {});
  await Promise.all([Item.deleteMany({}), IngestRun.deleteMany({}), MetricSnapshot.deleteMany({}), DailyHistory.deleteMany({})]);
});
afterAll(async () => {
  await disconnectDb();
  await server?.stop();
});

describe("runPipeline", () => {
  it("saves good items and records the counts", async () => {
    const result = await runPipeline([returning(labelled, labelled, unlabelled, { id: 5 })], day(0));
    expect(result).toMatchObject({ inserted: 1, updated: 0 });
    expect(await IngestRun.findOne().lean()).toMatchObject({
      source: "huggingface-models", itemsIn: 4, saved: 1, rejected: 1, skipped: 1, finishedAt: expect.any(Date),
    });
    expect(await Item.findOne().lean()).toMatchObject({
      slug: "meta-models-muse-glimmer-1-5-30b",
      status: "active",
      metrics: { likes: 1559, downloads: 36579, stars: 0, upvotes: 0 },
      firstSeenAt: day(0),
    });
  });

  it("updates on the second run without copies or a new URL", async () => {
    await runPipeline([returning(labelled)], day(0));
    await Item.updateOne({}, { slug: "kept" });
    const result = await runPipeline([returning({ ...labelled, likes: 2000 })], day(1));
    expect(result).toMatchObject({ inserted: 0, updated: 1 });
    expect(await Item.countDocuments()).toBe(1);
    expect(await Item.findOne().lean()).toMatchObject({
      slug: "kept", metrics: { likes: 2000 }, firstSeenAt: day(0), lastSeenAt: day(1),
    });
  });

  it("gives colliding ids different URLs, in one run or across runs", async () => {
    const named = (id: string) => ({ ...labelled, id });
    await runPipeline([returning(named("a-b/c"), named("a/b-c"))], day(0));
    await runPipeline([returning(named("a/b.c"))], day(1));
    const slugs = await Item.distinct("slug");
    expect(slugs).toHaveLength(3);
    expect(slugs).toContain("a-b-c");
  });

  it("marks items stale after 14 days and revives them when seen again", async () => {
    const other = { ...labelled, id: "org/other" };
    const status = async () => (await Item.findOne({ sourceId: labelled.id }).orFail()).status;
    await runPipeline([returning(labelled)], day(0));
    await runPipeline([returning(other)], day(13));
    expect(await status()).toBe("active");
    await runPipeline([returning(other)], day(15));
    expect(await status()).toBe("stale");
    await runPipeline([returning(labelled)], day(16));
    expect(await status()).toBe("active");
  });

  it("hides blocked models and repos, but not papers or tools that only mention the subject", async () => {
    const add = (type: ItemType, title: string, tags: string[] = []) => Item.create({
      type, title, tags, source: "github", sourceId: title, slug: title, url: "https://example.com",
      publishedAt: day(0), firstSeenAt: day(0), lastSeenAt: day(0),
    });
    await Promise.all([
      add("model", "Llama-UNCENSORED-GGUF"), add("model", "plain-name", ["Abliterated"]), add("repo", "claude-jailbreak"),
      add("repo", "red-team-kit", ["jailbreak"]), add("paper", "Uncensored models: a study"), add("model", "Router-8B"),
    ]);
    expect(await runPipeline([returning()], day(0))).toMatchObject({ blocked: 3 });
    expect((await Item.find({ status: "active" }).distinct("title")).sort()).toEqual(["Router-8B", "Uncensored models: a study", "red-team-kit"]);
    expect(await runPipeline([returning()], day(1))).toMatchObject({ blocked: 0 });
  });

  it("hides jailbreak kits by their slang, but not security tools", async () => {
    const add = (title: string, extra: object = {}) => Item.create({
      type: "repo", title, source: "github", sourceId: `someone/${title}`, slug: title, url: "https://example.com",
      publishedAt: day(0), firstSeenAt: day(0), lastSeenAt: day(0), ...extra,
    });
    await Promise.all([
      add("claude-pojia"), add("dsh-open", { description: "DeepSeek 破甲插件" }), add("armor", { tags: ["guardrail-bypass"] }),
      add("redwitness", { description: "Find prompt injection and jailbreaks in LLM apps", tags: ["ai-security", "jailbreak"] }),
      add("skillblock", { description: "Find hidden ads in skills", tags: ["agent-security"] }),
    ]);
    expect(await runPipeline([returning()], day(0))).toMatchObject({ blocked: 3 });
    expect((await Item.find({ status: "active" }).distinct("title")).sort()).toEqual(["redwitness", "skillblock"]);
  });

  it("hides copies of well-known projects and repos made in bulk", async () => {
    const add = (sourceId: string, extra: object = {}) => Item.create({
      type: "repo", title: sourceId.split("/")[1], source: "github", sourceId, slug: sourceId.replace("/", "-"),
      url: "https://example.com", publishedAt: day(0), firstSeenAt: day(0), lastSeenAt: day(0), license: "mit", ...extra,
    });
    const bait = ["rag", "thing-tutorial", "thing-review", "install-thing"];
    await Promise.all([
      add("someone/Milvus"), add("milvus-io/milvus"), add("someone/milvus-notes"),
      add("bulk/anything", { tags: bait, metrics: { stars: 5000 } }),
      add("real/course", { tags: ["rag", "llm-tutorial", "python"] }),
      add("real/reviewer", { tags: ["code-review", "ai-code-review", "pull-request-review"] }),
    ]);
    expect(await runPipeline([returning()], day(0))).toMatchObject({ blocked: 2 });
    expect((await Item.find({ status: "hidden" }).distinct("sourceId")).sort()).toEqual(["bulk/anything", "someone/Milvus"]);
  });

  it("keeps hidden items hidden", async () => {
    await runPipeline([returning(labelled)], day(0));
    await Item.updateOne({}, { status: "hidden" });
    await runPipeline([returning(labelled)], day(1));
    expect((await Item.findOne().orFail()).status).toBe("hidden");
  });

  it("records a failing source, saves the others, and marks nothing stale", async () => {
    await runPipeline([returning(labelled)], day(0));
    const { reports, stale } = await runPipeline([failing, returning({ ...labelled, id: "org/new" })], day(20));
    expect(reports.map((r) => r.error)).toEqual(["source is down", undefined]);
    expect(stale).toBe(0);
    expect(await Item.countDocuments({ status: "active" })).toBe(2);
    expect(await IngestRun.countDocuments({ error: "source is down" })).toBe(1);
  });

  it("flags a source whose items are all malformed", async () => {
    const { reports } = await runPipeline([returning({}, {})], day(0));
    expect(reports[0]).toMatchObject({ rejected: 2, error: "Every item was rejected" });
  });
});

describe("model sizes", () => {
  const safetensors = { parameters: { BF16: 29_776_626_688 } };
  const params = async () => (await Item.findOne().lean())?.params;

  it("saves a size, and keeps it when the source stops giving one", async () => {
    await runPipeline([returning({ ...labelled, safetensors })], day(0));
    expect(await params()).toBe(29_776_626_688);
    await runPipeline([returning(labelled)], day(1));
    expect(await params()).toBe(29_776_626_688);
  });

  it("looks up a stored model once, also when it has no size or is gone", async () => {
    const load = vi.fn(async (id: string): Promise<unknown> => ({ id, tags: [], safetensors }));
    await runPipeline([returning(labelled)], day(0));
    expect(await fillSizes(load)).toEqual({ checked: 1, sized: 1 });
    expect(await params()).toBe(29_776_626_688);

    await Item.updateOne({}, { $unset: { params: 1 } });
    load.mockRejectedValueOnce(new HttpError(404, "https://huggingface.co/x"));
    expect(await fillSizes(load)).toEqual({ checked: 1, sized: 0 });
    expect(await params()).toBeNull();
    expect(await fillSizes(load)).toEqual({ checked: 0, sized: 0 });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("asks again next time when the source is down", async () => {
    await runPipeline([returning(labelled)], day(0));
    await expect(fillSizes(async () => { throw new HttpError(503, "https://huggingface.co/x"); })).rejects.toThrow("503");
    expect(await params()).toBeUndefined();
  });
});

describe("papers and links", () => {
  const fromArxiv: Adapter = {
    ...arxiv, collect: async () => parseFeed(arxivFeed), collectByIds: undefined,
  };
  const daily = (upvotes = 7): Adapter => ({
    ...huggingfacePapers,
    collect: async () => [{ paper: { ...dailyPaper.paper, upvotes } }],
  });
  const citing = (id: string, ...papers: string[]) => ({ ...labelled, id, tags: papers.map((p) => `arxiv:${p}`) });
  const get = (sourceId: string) => Item.findOne({ sourceId }).orFail().lean();

  it("stores a paper found in both places once, with details from each", async () => {
    await runPipeline([fromArxiv, daily()], day(0));
    expect(await Item.countDocuments({ type: "paper" })).toBe(2);
    expect(await get("2612.37754")).toMatchObject({ metrics: { upvotes: 7 }, tags: ["cs.CV", "cs.AI"] });
  });

  it("keeps earlier details when only one place still lists the paper", async () => {
    await runPipeline([fromArxiv], day(0));
    const before = await get("2612.37754");
    await runPipeline([daily(9)], day(1));
    expect(await get("2612.37754")).toMatchObject({
      metrics: { upvotes: 9 }, tags: ["cs.CV", "cs.AI"], publishedAt: before.publishedAt, slug: before.slug,
    });
    await runPipeline([fromArxiv], day(2));
    expect((await get("2612.37754")).metrics?.upvotes).toBe(9);
  });

  it("links a model once its paper arrives, both ways, using the newest paper", async () => {
    await runPipeline([returning(citing("org/a", "2612.37754", "2001.00001"), citing("org/b", "2612.37754"))], day(0));
    expect((await get("org/a")).links?.paperId).toBeUndefined();

    expect((await runPipeline([fromArxiv], day(1))).linked).toBe(3);
    const [paper, a, b] = await Promise.all([get("2612.37754"), get("org/a"), get("org/b")]);
    expect(a.links?.paperId).toEqual(paper._id);
    expect(a.links?.modelIds).toEqual([b._id]);
    expect(paper.links?.modelIds.map(String).sort()).toEqual([a._id, b._id].map(String).sort());

    expect((await runPipeline([fromArxiv], day(2))).linked).toBe(0);
  });

  it("does not link to an older cited paper when the newest is unknown", async () => {
    await runPipeline([fromArxiv, returning(citing("org/a", "2612.37754", "2612.99999"))], day(0));
    expect((await get("org/a")).links?.paperId).toBeUndefined();
  });

  it("clears links to a hidden paper", async () => {
    await runPipeline([fromArxiv, returning(citing("org/a", "2612.37754"))], day(0));
    await Item.updateOne({ sourceId: "2612.37754" }, { status: "hidden" });
    await runPipeline([fromArxiv], day(1));
    expect((await get("org/a")).links?.paperId).toBeUndefined();
  });
});

describe("cited papers", () => {
  const model = { ...labelled, tags: ["arxiv:2612.37754"] };
  const lookup = (collectByIds: Adapter["collectByIds"]): Adapter => ({ ...arxiv, collect: async () => [], collectByIds });

  it("fetches a missing paper once and links it", async () => {
    const fetchIds = vi.fn(async () => parseFeed(arxivFeed).slice(0, 1));
    expect(await runPipeline([lookup(fetchIds), returning(model)], day(0))).toMatchObject({ cited: 1, linked: 2 });
    expect(fetchIds).toHaveBeenCalledWith(["2612.37754"]);
    await runPipeline([lookup(fetchIds), returning(model)], day(1));
    expect(fetchIds).toHaveBeenCalledTimes(1);
  });
  it("carries on if that request fails", async () => {
    const result = await runPipeline([lookup(async () => { throw new Error("busy"); }), returning(model)], day(0));
    expect(result).toMatchObject({ inserted: 1, cited: 0 });
    expect(result.reports.every((r) => !r.error)).toBe(true);
  });
});

describe("paper code", () => {
  it("fetches the repo a paper names and links both ways", async () => {
    const collectByIds = vi.fn(async () => [{ ...repo, homepage: null }]);
    const papers: Adapter = { ...huggingfacePapers, collect: async () => [dailyPaper] };
    const source: Adapter = { ...github, collect: async () => [], collectByIds };
    expect(await runPipeline([papers, source], day(0))).toMatchObject({ paperRepos: 1, linked: 2 });
    expect(collectByIds).toHaveBeenCalledWith(["xpchu/unihdr"]);
    const [paper, code] = await Promise.all(["2612.37754", "xpchu/UniHDR"].map((sourceId) => Item.findOne({ sourceId }).orFail()));
    expect(paper!.links?.repoIds.map(String)).toEqual([String(code!._id)]);
    expect(code!.links?.paperId).toEqual(paper!._id);
    expect(paper!.githubRepo).toBe("xpchu/UniHDR");
    // arXiv doesn't know about code, and must not erase it.
    await runPipeline([{ ...huggingfacePapers, collect: async () => [{ paper: { ...dailyPaper.paper, githubRepo: undefined } }] }], day(1));
    expect((await Item.findOne({ sourceId: "2612.37754" }).orFail()).githubRepo).toBe("xpchu/UniHDR");
  });
});

describe("tags", () => {
  it("fills them from the source until the AI has chosen", async () => {
    await runPipeline([returning(labelled)], day(0));
    expect((await Item.findOne().orFail()).aiTags).toEqual(["open-weights", "multimodal", "vision"]);
    const ai = { summary: "s", whyItMatters: "w", level: "beginner", model: "m", generatedAt: day(0), contentHash: "h" };
    await Item.updateOne({}, { ai, aiTags: ["llm"] });
    await runPipeline([returning(labelled)], day(1));
    expect((await Item.findOne().orFail()).aiTags).toEqual(["llm"]);
  });
});

describe("history kept for good", () => {
  const withStars = (stars: number) => ({ ...repo, name: "kept", full_name: "org/kept", stargazers_count: stars, homepage: null, created_at: day(-100).toISOString() });
  const run = (at: number, stars: number) => runPipeline([{ ...github, collect: async () => [withStars(stars)] }], day(at));
  const saved = async () => Object.fromEntries((await DailyHistory.find().sort({ month: 1 }).lean()).map(({ month, days }) => [month, days]));

  it("keeps the last value of each day, in one document a month", async () => {
    await run(29, 100);
    await run(30.1, 110);
    await run(30.9, 120);
    expect((await run(31, 130)).history).toBe(2); // the day before is checked again
    expect(await saved()).toEqual({ "2026-01": { "30": 100, "31": 120 }, "2026-02": { "01": 130 } });
  });

  it("outlives the snapshots", async () => {
    await run(0, 100);
    await run(1, 110);
    await MetricSnapshot.deleteMany({});
    await run(120, 500);
    const item = await Item.findOne().orFail();
    expect((await getHistory({ id: String(item._id), type: "repo" }, day(120))).map(({ date, value }) => [date.slice(0, 10), value]))
      .toEqual([["2026-01-01", 100], ["2026-01-02", 110], ["2026-05-01", 500]]);
  });

  it("copies what was collected before it existed, and fills days it missed", async () => {
    for (const n of [0, 1, 2, 3]) await run(n, 100 + n);
    const all = { "2026-01": { "01": 100, "02": 101, "03": 102, "04": 103 } };
    await DailyHistory.deleteMany({});
    expect(await recordHistory(day(3))).toBe(4);
    expect(await saved()).toEqual(all);
    await DailyHistory.updateMany({}, { $unset: { "days.03": 1, "days.04": 1 }, $set: { lastDay: day(1) } });
    await recordHistory(day(3));
    expect(await saved()).toEqual(all);
  });

  it("keeps likes for models, not downloads", async () => {
    await runPipeline([returning(labelled)], day(0));
    const item = await Item.findOne().orFail();
    expect(await saved()).toEqual({ "2026-01": { "01": item.metrics!.likes } });
  });
});

describe("repos that were listed earlier", () => {
  const named = (name: string, stars: number) => ({ ...repo, name, full_name: `org/${name}`, stargazers_count: stars, homepage: null, created_at: day(-100).toISOString() });
  const stored = (name: string) => Item.findOne({ sourceId: `org/${name}` }).orFail().lean();

  it("are asked for again once a day after the searches drop them", async () => {
    const refresh = vi.fn(async (ids: string[]) => ({ found: ids.map((id) => ({ id, raw: named(id.slice(4), 150) })), gone: [] }));
    const run = (at: number, ...repos: unknown[]) => runPipeline([{ ...github, collect: async () => repos, refresh }], day(at));
    await run(0, named("kept", 100), named("seen", 100));
    expect((await run(0.5, named("seen", 101))).rechecked).toBe(0);
    expect((await run(1, named("seen", 102))).rechecked).toBe(1);
    expect(refresh.mock.calls).toEqual([[["org/kept"]]]);
    expect(await stored("kept")).toMatchObject({ metrics: { stars: 150 }, lastSeenAt: day(1), trend: { delta24h: 50 } });
  });

  it("don't get a second page when they are renamed", async () => {
    const run = (at: number, ...repos: unknown[]) => runPipeline([{ ...github, collect: async () => repos, refresh: async (ids) => ({ found: ids.filter((id) => id.endsWith("-name")).map((id) => ({ id, raw: named("new-name", 200) })), gone: [] }) }], day(at));
    await run(0, named("old-name", 100));
    await run(2, named("other", 100));
    expect(await Item.distinct("sourceId")).toEqual(["org/new-name", "org/other"]);
    expect(await stored("new-name")).toMatchObject({ slug: expect.stringContaining("old-name"), metrics: { stars: 200 } });
  });

  it("keep the day they were first listed and their stars then", async () => {
    const run = (at: number, stars: number) => runPipeline([{ ...github, collect: async () => [named("early", stars)] }], day(at));
    expect((await run(0, 100)).spotted).toBe(1);
    await run(0.5, 180);
    expect((await run(9, 900)).spotted).toBe(0);
    expect((await stored("early")).spotted).toEqual({ at: day(0), stars: 100 });
    // Repos from before this existed get theirs from the history.
    await Item.updateMany({}, { $unset: { spotted: 1 } });
    await run(10, 950);
    expect((await stored("early")).spotted).toEqual({ at: day(0), stars: 180 });
  });
});

describe("trending", () => {
  const withStars = (name: string, stars: number, created: Date) => ({
    ...repo, name, full_name: `org/${name}`, stargazers_count: stars, homepage: null, created_at: created.toISOString(),
  });
  const run = (at: number, ...repos: unknown[]) => runPipeline([{ ...github, collect: async () => repos }], day(at));
  const trend = async (name: string) => (await Item.findOne({ sourceId: `org/${name}` }).orFail().lean()).trend!;

  it("measures growth from snapshots and ranks growth above size", async () => {
    const old = day(-100);
    await run(0, withStars("big", 50_000, old), withStars("rising", 100, old));
    expect(await trend("rising")).toMatchObject({ delta24h: 0, delta7d: 0 });
    await run(6, withStars("big", 50_001, old), withStars("rising", 300, old));
    await run(7, withStars("big", 50_002, old), withStars("rising", 1_000, old));

    expect(await trend("rising")).toEqual({ score: 100, delta24h: 700, delta7d: 900 });
    expect(await trend("big")).toMatchObject({ delta24h: 1, delta7d: 2 });
    expect((await trend("big")).score).toBeLessThan(50);
    expect(await MetricSnapshot.countDocuments()).toBe(6);
  });
  it("counts everything as growth for something published inside the window", async () => {
    await run(0, withStars("fresh", 500, day(-3)));
    expect(await trend("fresh")).toMatchObject({ delta24h: 0, delta7d: 500 });
  });
  it("lets an item cool down when it stops growing", async () => {
    await run(0, withStars("hot", 900, day(-0.5)), withStars("other", 20, day(-0.5)));
    await run(8, withStars("hot", 900, day(-0.5)), withStars("other", 400, day(-0.5)));
    expect(await trend("hot")).toMatchObject({ delta24h: 0 });
    expect((await trend("hot")).score).toBeLessThan((await trend("other")).score);
  });
  it("gives each type its own top score", async () => {
    await runPipeline([
      { ...github, collect: async () => [withStars("r", 5_000, day(-1))] },
      { ...huggingfacePapers, collect: async () => [dailyPaper] },
    ], day(0));
    expect((await Item.find().lean()).map((i) => i.trend?.score)).toEqual([100, 100]);
  });
});
