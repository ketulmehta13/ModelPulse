import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { badgeMarkdown, badgeSvg, badgeText } from "@/lib/badge";
import { alignLines, axis, spread } from "@/lib/chart";
import { compareImagePath, comparePath, parseCompared, standout, versus } from "@/lib/compare";
import { DAY_MS } from "@/lib/constants";
import { connectDb, disconnectDb } from "@/lib/db";
import { formatTimes, timeAgo } from "@/lib/display";
import { withFilters } from "@/lib/address";
import { parseFilters } from "@/lib/filters";
import { FRAMEWORK_GUIDES, GROUP_EXPLAINED } from "@/lib/framework-guides";
import { FRAMEWORK_GROUPS, FRAMEWORKS } from "@/lib/frameworks";
import { ensureIndexes, Item, MetricSnapshot } from "@/lib/models";
import { getBadge, getBest, getCards, getComparable, getCompared, getFrameworkCard, getFrameworks, getHistory, getHome, getIndexableItems, getItem, getMentions, getNews, getRelated, getSearchWords, getSpotted, getTagCounts, listItems, suggestItems } from "@/lib/queries";
import { parseIds, savedLink } from "@/lib/saved";
import { nextVisit, parseVisit, VISIT_GAP_MS, visitText } from "@/lib/visit";
import { isIndexable } from "@/lib/visibility";
import { COMPUTERS, findComputer } from "@/lib/hardware";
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
    expect(seen).toHaveLength(32);
    expect(new Set(seen).size).toBe(32);
  });
  it("filters by type, tag, license and window", async () => {
    expect(await titles({ type: "paper", tag: "rag" })).toEqual(["Retrieval That Knows When to Stop"]);
    expect(await titles({ license: "gpl-3.0" })).toEqual(["live-captions"]);
    const open = await listItems({ open: "1" });
    expect(open.items.every((i) => i.tags.includes("open-weights"))).toBe(true);
    const recent = await titles({ type: "model", window: "7d" });
    expect(recent).toContain("AskFirst-70B");
    expect(recent).not.toContain("Compact-Embed-v2");
  });
  it("lists only papers with public code", async () => {
    const { items } = await listItems(parseFilters({ code: "1" }));
    expect(items.map((i) => i.title)).toContain("Sparse Routing for Long-Context Language Models");
    expect(items.every((i) => i.type === "paper" && i.code)).toBe(true);
    const papers = (await listItems({ type: "paper" })).items;
    expect(papers.filter((i) => i.code)).toHaveLength(items.length);
    expect(papers.length).toBeGreaterThan(items.length);
    expect(await titles({ code: "1", type: "model" })).toEqual([]);
    expect(parseFilters({ code: "yes" })).toEqual({});
  });
  it("lists repos by programming language and framework", async () => {
    expect((await titles({ stack: "python" })).sort()).toEqual(["langchain", "llama_index", "ragkit", "router"]);
    expect(await titles({ stack: "rust" })).toEqual(["tinyserve"]);
    expect((await listItems({ stack: "rust" })).items[0]!.stack).toBe("Rust");
    // A framework lists what names it; a group lists the frameworks themselves.
    expect((await titles({ framework: "langchain" })).sort()).toEqual(["askfirst", "ragkit"]);
    expect(await titles({ framework: "langchain", stack: "python" })).toEqual(["ragkit"]);
    expect(await titles({ framework: "agent-frameworks" })).toEqual(["langchain"]);
    expect(await titles({ framework: "langchain", type: "model" })).toEqual([]);
    expect(parseFilters({ stack: "cobol", framework: "nope" })).toEqual({});
  });
  it("suggests a well-known framework first", async () => {
    expect((await suggestItems("lang"))[0]).toMatchObject({ title: "langchain", type: "repo" });
    expect((await suggestItems("lang", { type: "model" })).every((item) => item.type === "model")).toBe(true);
    expect((await getFrameworkCard({ repo: "langchain-ai/langchain" }))?.metric).toBe(130_000);
    expect(await getFrameworkCard({ repo: "crewAIInc/crewAI" })).toBeNull();
  });
  it("does not call a framework new when ingest first finds it", async () => {
    await Item.updateOne({ title: "langchain" }, { firstSeenAt: new Date() });
    const since = String(Date.now() - 60_000);
    expect(await titles({ since })).not.toContain("langchain");
    const card = (await getFrameworkCard({ repo: "langchain-ai/langchain" }))!;
    expect(card.foundAt).toBe(card.publishedAt);
  });
  it("lists only models of a known size that fit a computer", async () => {
    expect(await titles({ fits: "rtx-4060" })).toEqual(expect.arrayContaining(["Router-8B-Instruct", "Router-1B", "ChartReader-3B"]));
    expect(await titles({ fits: "rtx-4060" })).toHaveLength(3);
    expect(await titles({ fits: "gpu-48" })).toContain("AskFirst-70B");
    expect(await titles({ fits: "gpu-4", tag: "llm" })).toEqual(["Router-1B"]);
    expect(await titles({ fits: "rtx-4060", type: "repo" })).toEqual([]);
    // An unknown computer is ignored, like every other odd value.
    expect(parseFilters({ fits: "toaster" })).toEqual({});
    expect(COMPUTERS.flatMap((group) => group.items).every(({ id }) => findComputer(id)?.id === id)).toBe(true);
  });
  it("searches parts of names, descriptions and owners, and survives odd input", async () => {
    expect((await titles({ q: "rout" })).sort()).toEqual(["Router-1B", "Router-8B-Instruct", "Sparse Routing for Long-Context Language Models", "router"]);
    expect(await titles({ q: "offline captions" })).toEqual(["live-captions"]);
    expect(await titles({ q: "voxfield" })).toHaveLength(3);
    for (const q of ['"', "(.*", "\\", "$where", "zzzz"]) expect(await titles({ q })).toEqual([]);
  });
  it("puts matching names before items that only mention the word", async () => {
    const before = await Item.find({ title: { $in: ["router", "live-captions", "tinyserve"] } }).lean();
    // The only mention grows fastest and the exact name slowest, so growth alone would turn the order around.
    await Item.updateOne({ title: "live-captions" }, { description: "Captions that run next to router", "trend.score": 99 });
    await Item.updateOne({ title: "tinyserve" }, { orgOrAuthors: ["myrouters"], "trend.score": 98 });
    await Item.updateOne({ title: "router" }, { "trend.score": 1 });
    const all = (await listItems({ q: "router" })).items.map((i) => i.title);
    expect(all[0]).toBe("router");
    expect(all.slice(1, 3).sort()).toEqual(["Router-1B", "Router-8B-Instruct"]);
    expect(all.indexOf("tinyserve")).toBe(3);
    expect(all.indexOf("live-captions")).toBeGreaterThan(3);
    // One at a time gives the same list: nothing is lost or repeated between groups.
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await listItems({ q: "router" }, cursor, 1);
      seen.push(...page.items.map((i) => i.title));
      cursor = page.next;
    } while (cursor);
    expect(seen).toEqual(all);
    expect((await listItems({ q: "router", sort: "new" })).items).toHaveLength(all.length);
    await Promise.all(before.map(({ _id, ...item }) => Item.replaceOne({ _id }, item)));
  });
  it("knows the words to compare a mistyped search with", async () => {
    const words = new Map(await getSearchWords());
    expect(words.get("router")).toBeGreaterThan(1);
    expect(words.has("ollama")).toBe(true);
    // In one name only.
    expect(words.has("tinyserve")).toBe(false);
  });
  it("pages through everything newest first, also when dates are equal", async () => {
    await Item.updateMany({ type: "paper" }, { publishedAt: new Date("2026-06-01") });
    const seen: { id: string; publishedAt: string }[] = [];
    let cursor: string | undefined;
    do {
      const page = await listItems({ sort: "new" }, cursor, 7);
      seen.push(...page.items);
      cursor = page.next;
    } while (cursor);
    expect(new Set(seen.map((i) => i.id)).size).toBe(32);
    const dates = seen.map((i) => i.publishedAt);
    expect(dates).toEqual([...dates].sort().reverse());

    await Item.updateOne({ title: "AskFirst-70B" }, { "metrics.likes": 0 });
    expect(await titles({ sort: "new", type: "model" })).not.toContain("AskFirst-70B");
    expect(await titles({ type: "model" })).toContain("AskFirst-70B");
  });
  it("lists items in any of the followed topics", async () => {
    const { items } = await listItems(parseFilters({ topics: "rag,robotics" }));
    expect(items.length).toBeGreaterThan(3);
    expect(items.every((i) => i.tags.includes("rag") || i.tags.includes("robotics"))).toBe(true);
    expect((await listItems(parseFilters({ topics: "rag,robotics", tag: "robotics" }))).items.every((i) => i.tags.includes("robotics"))).toBe(true);
    // The same topics always read the same, and unknown ones are ignored.
    expect(parseFilters({ topics: "vision,agents,nope,vision,$ne" })).toEqual({ topics: "vision,agents" });
    for (const topics of ["", "nope", ","]) expect(Object.values(parseFilters({ topics })).some(Boolean)).toBe(false);
  });
  it("ignores a broken cursor", async () => {
    expect((await listItems({}, "nonsense", 3)).items).toHaveLength(3);
  });
});

describe("suggestItems", () => {
  const suggested = async (q: string, limit?: number) => (await suggestItems(q, { limit })).map((i) => i.title);

  it("puts titles that start with the text first, without repeats", async () => {
    const found = await suggested("rout");
    expect(found.sort()).toEqual(["Router-1B", "Router-8B-Instruct", "Sparse Routing for Long-Context Language Models", "router"]);
    expect((await suggested("captions"))[0]).toBe("live-captions");
    expect(await suggested("voxfield")).toHaveLength(3);
  });
  it("keeps to the limit and survives odd input", async () => {
    expect(await suggested("a", 5)).toHaveLength(5);
    for (const q of ['"', "(.*", "\\", "$where", "zzzz", "]-["]) expect(await suggested(q)).toEqual([]);
  });
});

describe("news since a visit", () => {
  const HOUR = 3_600_000;

  it("counts exactly what the list shows, without hidden, unnoticed or older items", async () => {
    const since = String(Date.now() - 60 * HOUR);
    const list = (await listItems({ since })).items;
    const news = await getNews(since, []);
    expect(list.length).toBeGreaterThan(2);
    expect(news.counts.reduce((sum, { count }) => sum + count, 0)).toBe(list.length);
    expect(news.top).toEqual(list.slice(0, 3));
    expect(news.saved).toBeUndefined();
    expect(news.inTopics).toBe(0);
    const vision = await getNews(since, [], "vision,agents");
    expect(vision.inTopics).toBe(list.filter((item) => item.tags.includes("vision") || item.tags.includes("agents")).length);
    expect(vision.inTopics).toBeGreaterThan(0);
    expect(list.every((item) => Date.parse(item.foundAt) > Number(since))).toBe(true);

    // A project that was old when we found it is no news, in the count, the list and the label.
    const late = list.find((item) => item.type === "repo")!;
    await Item.updateOne({ _id: late.id }, { publishedAt: new Date(Date.now() - 200 * 24 * HOUR) });
    expect((await getNews(since, [])).counts.reduce((sum, { count }) => sum + count, 0)).toBe(list.length - 1);
    expect((await listItems({ since })).items.map(({ id }) => id)).not.toContain(late.id);
    const old = (await listItems({ type: "repo" })).items.find(({ id }) => id === late.id)!;
    expect(old.foundAt).toBe(old.publishedAt);
    await Item.updateOne({ _id: late.id }, { publishedAt: new Date(late.publishedAt) });

    const model = list.find((item) => item.type === "model")!;
    const total = async () => (await getNews(since, [])).counts.reduce((sum, { count }) => sum + count, 0);
    const before = (await Item.findById(model.id).select("metrics.likes").lean())!.metrics!.likes;
    await Item.updateOne({ _id: model.id }, { "metrics.likes": 1 });
    expect(await total()).toBe(list.length - 1);
    await Item.updateOne({ _id: model.id }, { "metrics.likes": before, status: "hidden" });
    expect(await total()).toBe(list.length - 1);
    await Item.updateOne({ _id: model.id }, { status: "active" });

    expect(await getNews(String(Date.now()), [])).toMatchObject({ counts: [{ count: 0 }, { count: 0 }, { count: 0 }], top: [] });
  });
  it("names the saved item that grew most", async () => {
    const cards = (await listItems({}, undefined, 24)).items;
    const best = Math.max(...cards.map((card) => card.delta7d));
    expect((await getNews(String(Date.now()), cards.map((card) => card.id))).saved?.delta7d).toBe(best);
  });
  it("starts a new visit only after a break", () => {
    const start = 1_766_000_000_000;
    const first = nextVisit(null, start);
    expect(first).toEqual({ latest: start });
    const reading = nextVisit(first, start + VISIT_GAP_MS - 1);
    expect(reading.previous).toBeUndefined();
    const back = nextVisit(reading, start + 5 * HOUR);
    expect(back.previous).toBe(reading.latest);
    expect(nextVisit(back, start + 5 * HOUR + 1000).previous).toBe(reading.latest);
    // A clock that was set back does not start one.
    expect(nextVisit(back, start).previous).toBe(reading.latest);
    for (const visit of [first, back]) expect(parseVisit(visitText(visit))).toEqual(visit);
    for (const bad of ["", "nonsense", "1,2", ","]) expect(parseVisit(bad)).toBeNull();
    for (const since of ["abc", "-5", "12", "9".repeat(20)]) expect(parseFilters({ since })).toEqual({});
  });
});

describe("saved items", () => {
  it("returns cards in the order of the list, also stale ones, but never hidden ones", async () => {
    const [a, b, c] = (await listItems({}, undefined, 3)).items.map((i) => i.id) as [string, string, string];
    await Item.updateOne({ _id: a }, { status: "stale" });
    await Item.updateOne({ _id: b }, { status: "hidden" });
    expect((await getCards([c, "0".repeat(24), b, a])).map((i) => i.id)).toEqual([c, a]);
    await Item.updateMany({ _id: { $in: [a, b] } }, { status: "active" });
  });
  it("keeps only valid ids, each once, and survives a trip through a link", () => {
    const [a, b] = ["a".repeat(24), "b".repeat(24)] as const;
    expect(parseIds(`${a},nonsense,,${b},${a}`)).toEqual([a, b]);
    for (const bad of [null, {}, 5, "", [{ $ne: 1 }, 7]]) expect(parseIds(bad)).toEqual([]);
    expect(parseIds(new URL(savedLink("https://example.com", [b, a])).hash.slice(1))).toEqual([b, a]);
  });
});

describe("comparisons", () => {
  const router = "sample-northlight-router-8b-instruct";
  const chart = "sample-lumen-chartreader-3b";

  it("returns models in the order asked, without hidden, unknown or other items", async () => {
    const guard = "sample-harbor-guard-mini";
    await Item.updateOne({ slug: guard }, { status: "hidden" });
    const repo = (await Item.findOne({ type: "repo" }).lean())!.slug;
    const found = await getCompared([chart, repo, guard, "nope", router]);
    await Item.updateOne({ slug: guard }, { status: "active" });
    expect(found.map((model) => model.slug)).toEqual([chart, router]);
    expect(found[1]).toMatchObject({ title: "Router-8B-Instruct", params: 8e9, license: "apache-2.0", level: "intermediate" });
    expect(await getCompared([])).toEqual([]);
  });
  it("suggests only models when asked to", async () => {
    const found = await suggestItems("rout", { type: "model" });
    expect(found.map((item) => item.title).sort()).toEqual(["Router-1B", "Router-8B-Instruct"]);
  });
  it("finds repos, and popular ones to put next to a repo", async () => {
    const [ragkit] = await getCompared(["sample-stacks-ragkit-repo", "sample-northlight-router-8b-instruct"], "repo");
    expect(ragkit).toMatchObject({ title: "ragkit", slug: "sample-stacks-ragkit-repo" });
    expect(ragkit!.stars).toBeGreaterThan(0);
    const others = await getComparable("sample-stacks-ragkit-repo");
    expect(others.length).toBeGreaterThan(0);
    expect(others.every((other) => other.type === "repo" && other.slug !== "sample-stacks-ragkit-repo")).toBe(true);
    expect(await getComparable("nope")).toEqual([]);
  });
  it("writes the address of a repo comparison and its picture, and names repos apart", () => {
    expect(comparePath(["a", "b"], "repo")).toBe("/compare/repos?r=a,b");
    expect(comparePath([], "repo")).toBe("/compare/repos");
    expect(compareImagePath(["a", "b"])).toBe("/compare/repos/image?r=a,b");
    expect(versus([{ title: "x", sourceId: "a/x" }, { title: "y", sourceId: "b/y" }])).toBe("x vs y");
    expect(versus([{ title: "x", sourceId: "a/x" }, { title: "x", sourceId: "b/x" }])).toBe("a/x vs b/x");
  });
  it("reads three valid slugs at most, each once, and writes them back", () => {
    expect(parseCompared("a,b,a,c,d")).toEqual(["a", "b", "c"]);
    expect(parseCompared(["a,<b>,", "x"])).toEqual(["a"]);
    expect(parseCompared(undefined)).toEqual([]);
    expect(comparePath(["a", "b", "a"])).toBe("/compare?m=a,b");
    expect(comparePath([])).toBe("/compare");
  });
  it("marks a value only when it is alone at the top", () => {
    expect(standout([1, 3, 2], "high")).toBe(1);
    expect(standout([5, undefined, 2], "low")).toBe(2);
    expect(standout([3, 3, 1], "high")).toBe(-1);
    expect(standout([4, undefined], "high")).toBe(-1);
    expect(standout([0, -2], "high")).toBe(-1);
  });
});

describe("badges", () => {
  it("ranks an item by its place in the list of its type", async () => {
    const { items } = await listItems({ type: "repo" });
    const ranks = await Promise.all(items.map(async (i) => (await getBadge(i.slug))?.rank));
    expect(ranks).toEqual(items.map((_, i) => i + 1));
  });
  it("gives stale items no rank, and hidden or unknown ones no badge", async () => {
    const { slug } = (await listItems({ type: "repo" })).items[0]!;
    await Item.updateOne({ slug }, { status: "stale" });
    expect(await getBadge(slug)).toMatchObject({ type: "repo", metric: expect.any(Number) });
    expect((await getBadge(slug))?.rank).toBeUndefined();
    await Item.updateOne({ slug }, { status: "hidden" });
    expect(await getBadge(slug)).toBeNull();
    await Item.updateOne({ slug }, { status: "active" });
    expect(await getBadge("nope")).toBeNull();
  });
  it("shows the rank in the top 100, then growth, then the total", () => {
    const item = { type: "repo", rank: 4, delta7d: 1234, metric: 5000 } as const;
    expect(badgeText(item)).toBe("#4 trending repo");
    expect(badgeText({ ...item, rank: 101 })).toBe("+1.2K stars this week");
    expect(badgeText({ ...item, delta7d: 0 })).toBe("5K stars");
    expect(badgeSvg(badgeText(item))).toContain('aria-label="ModelPulse: #4 trending repo"');
    expect(badgeMarkdown({ type: "repo", slug: "a-b" })).toMatch(/^\[!\[.+\]\(http.+\/badge\/a-b\)\]\(http.+\/repos\/a-b\)$/);
  });
});

describe("pages", () => {
  it("builds the home page without repeating items", async () => {
    const { top, newThisWeek } = await getHome();
    expect(top.map((g) => g.items.length)).toEqual([6, 6, 6]);
    const ids = [...top.flatMap((g) => g.items), ...newThisWeek].map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("lists exactly the items search engines may index", async () => {
    const all = await Item.find().lean();
    const expected = all.filter(isIndexable).map((i) => i.slug).sort();
    expect(expected.length).toBeGreaterThan(0);
    expect((await getIndexableItems()).map((i) => i.slug).sort()).toEqual(expected);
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
    const history = await getHistory({ id: String(item._id), type: item.type });
    expect(history.length).toBeGreaterThan(25);
    expect(new Set(history.map((p) => p.date)).size).toBe(history.length);
    expect(history.at(-1)!.value).toBe(item.metrics?.stars);
    expect(history.at(-1)!.value).toBeGreaterThan(history[0]!.value);
  });
  it("counts tags", async () => {
    expect((await getTagCounts()).find((t) => t.tag === "robotics")?.count).toBe(2);
  });
});

describe("best-for lists", () => {
  it("orders by likes, leaves out what does not fit or is unknown, and counts the rest", async () => {
    const { items, total } = await getBest("models-for-8gb-graphics-card");
    expect(items.length).toBeGreaterThan(1);
    expect(total).toBeGreaterThanOrEqual(items.length);
    const likes = items.map((item) => item.metric);
    expect(likes).toEqual([...likes].sort((a, b) => b - a));
    expect(Math.min(...likes)).toBeGreaterThanOrEqual(20);
    expect(items.every((item) => item.type === "model" && item.params! <= 12.2e9)).toBe(true);
  });
  it("finds repos too, and nothing for an unknown list", async () => {
    const { items } = await getBest("tools-for-chatting-with-documents");
    expect(items.map((item) => item.title)).toContain("ragkit");
    expect(items[0]).toMatchObject({ title: "llama_index", license: "mit" });
    expect(await getBest("nope")).toEqual({ items: [], total: 0 });
  });
  it("counts the projects that name each framework", async () => {
    expect(await getMentions()).toEqual({ langchain: 2, qdrant: 1 });
  });
});

describe("spotted early", () => {
  it("ranks small repos by how many times over they grew, and counts the others too", async () => {
    const before = await Item.find({ type: "repo" }).select("spotted metrics status").lean();
    const at = new Date(Date.now() - 8 * DAY_MS);
    const set = (title: string, then: number, now: number, extra = {}) => Item.updateOne({ title }, { spotted: { at, stars: then }, "metrics.stars": now, ...extra });
    await Item.updateMany({ type: "repo" }, { $unset: { spotted: 1 } });
    await set("ragkit", 100, 900);
    await set("tinyserve", 100, 1_000);
    await set("router", 100, 150); // didn't double
    await set("askfirst", 20, 100); // doubled, but still tiny
    await set("live-captions", 100, 90, { status: "stale" }); // gone, and still in the record
    await set("agent-notebook", 5_000, 50_000); // was already big
    await set("langchain", 100, 130_000); // added by hand
    const { items, tracked, doubled } = await getSpotted();
    expect(items.map(({ title, spotted }) => [title, spotted.stars])).toEqual([["tinyserve", 100], ["ragkit", 100]]);
    expect([tracked, doubled]).toEqual([5, 3]);
    expect((await getSpotted(1)).items).toHaveLength(1);
    await Promise.all(before.map(({ _id, spotted, metrics, status }) => Item.updateOne({ _id }, { spotted, metrics, status })));
  });
  it("never rounds up", () => {
    expect([formatTimes(199, 100), formatTimes(684, 159), formatTimes(1_099, 100), formatTimes(5, 0)]).toEqual(["1.9×", "4.3×", "10×", "5.0×"]);
  });
});

describe("framework pages", () => {
  it("have an explanation for every framework and group, and none left over", () => {
    expect(Object.keys(FRAMEWORK_GUIDES).sort()).toEqual(FRAMEWORKS.map(({ id }) => id).sort());
    expect(Object.keys(GROUP_EXPLAINED).sort()).toEqual(FRAMEWORK_GROUPS.map(({ id }) => id).sort());
    for (const { what, when, docs } of Object.values(FRAMEWORK_GUIDES)) {
      expect(what).toMatch(/\.$/);
      expect(when).toMatch(/^[a-z].*\.$/);
      expect(docs).toMatch(/^https:\/\//);
    }
  });
  it("know the repos that ingest has found, by framework", async () => {
    const found = await getFrameworks();
    expect(Object.keys(found)).toEqual(["langchain", "llamaindex"]);
    expect(found.langchain).toMatchObject({ title: "langchain", metric: 130_000, stack: "Python" });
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

describe("timeAgo", () => {
  const now = Date.parse("2026-12-24T12:00:00Z");
  it.each([
    ["2026-12-24T12:00:30Z", "just now"], // a clock slightly behind
    ["2026-12-24T11:59:00Z", "1 minute ago"],
    ["2026-12-24T11:00:00Z", "1 hour ago"],
    ["2026-12-23T12:00:01Z", "23 hours ago"],
    ["2026-12-22T11:00:00Z", "2 days ago"],
    ["2026-11-01T00:00:00Z", "1 Nov 2026"],
  ])("%s is %s", (date, text) => expect(timeAgo(date, now)).toBe(text));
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

describe("lines in one chart", () => {
  const day = (n: number) => new Date(Date.UTC(2026, 0, n)).toISOString();
  const history = (...points: [number, number][]) => points.map(([n, value]) => ({ date: day(n), value }));
  it("starts on the first day all have, and counts new stars from there", () => {
    const lines = alignLines([history([1, 100], [2, 110], [3, 130]), history([2, 5], [3, 9])])!;
    expect(lines.dates).toEqual([day(2), day(3)]);
    expect(lines.total).toEqual([[110, 130], [5, 9]]);
    expect(lines.gained).toEqual([[0, 20], [0, 4]]);
  });
  it("keeps the last known value on a missing day", () => {
    expect(alignLines([history([1, 1], [2, 2], [3, 3]), history([1, 7], [3, 9])])!.total[1]).toEqual([7, 7, 9]);
  });
  it("can show only the last days", () => {
    expect(alignLines([history([1, 1], [20, 2], [40, 3])], 30)!.dates).toEqual([day(20), day(40)]);
  });
  it("is nothing without two days in common", () => {
    expect(alignLines([])).toBeNull();
    expect(alignLines([history([1, 1], [2, 2]), []])).toBeNull();
    expect(alignLines([history([1, 1], [2, 2]), history([2, 2])])).toBeNull();
  });
  it("keeps labels apart and inside the chart, in their own order", () => {
    expect(spread([50, 10, 90], 9)).toEqual([50, 10, 90]);
    expect(spread([100, 99, 100], 9)).toEqual([91, 82, 100]);
    expect(spread([0, 0], 9)).toEqual([0, 9]);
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
  it("has small steps for prices", () => {
    expect(axis([0, 0.28], 3, 1e-6)).toEqual({ min: 0, max: 0.3, ticks: [0, 0.1, 0.2, 0.3] });
    expect(axis([0, 0.00007], 3, 1e-6).ticks).toEqual([0, 0.00005, 0.0001]);
  });
});
