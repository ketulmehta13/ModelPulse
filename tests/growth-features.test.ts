import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { saveMonthly } from "@/ingest/monthly";
import { nameParts, readPrices, scoreFinder, storePrices, type Price, type Score } from "@/ingest/prices";
import { pickItems, postDaily, type Network } from "@/ingest/social";
import { asksPrice, cleanQuestion, EXAMPLES, guidesFor, keywords, readAnswer, topicsIn } from "@/lib/ask";
import { connectDb, disconnectDb } from "@/lib/db";
import { afterCheck, afterLook, EMPTY, isDue, isJump, parseFollow } from "@/lib/follow";
import { FRAMEWORK_GUIDES } from "@/lib/framework-guides";
import { findBest } from "@/lib/best";
import { HttpError } from "@/lib/http";
import { getLlm } from "@/lib/llm";
import { DailyHistory, ensureIndexes, Item, ModelPrice, MonthlyReport, PriceHistory, SocialPost } from "@/lib/models";
import { monthName, monthOf, monthRange } from "@/lib/month";
import { answersCost, filterPrices, formatUsd, highlights, parsePriceFilters, percent, priceChanges, pricePoints, pricesPath, type PastPrice, type PriceRow } from "@/lib/prices";
import { findByWords, getCosts, getMonthly, getMonths, getPrices } from "@/lib/queries";
import { blueskyPost, lengthOf, mastodonText, telegramHtml, type PostItem } from "@/lib/social";
import { findStack, parseAnswers, QUESTIONS, type Answers } from "@/lib/stack-finder";
import { buildSample } from "@/scripts/build-sample";

describe("price list", () => {
  const now = new Date("2026-12-30T00:00:00Z");
  const entry = (id: string, more: object = {}) => ({
    id, name: "Maker: Some Model", created: 1_798_207_066, context_length: 1000, hugging_face_id: null, expiration_date: null,
    architecture: { output_modalities: ["text"] }, pricing: { prompt: "0.0000003", completion: "0.0000012" }, ...more,
  });
  it("keeps normal text models and converts the price", () => {
    const data = [entry("maker/some"), entry("maker/some:free"), entry("~maker/latest"), entry("openrouter/auto", { pricing: { prompt: "-1", completion: "-1" } }),
      entry("maker/gone", { expiration_date: "2026-12-01" }), entry("maker/song", { architecture: { output_modalities: ["audio"] } }), { broken: true }];
    const prices = readPrices({ data }, now);
    expect(prices).toHaveLength(1);
    expect(prices[0]).toMatchObject({ key: "maker/some", name: "Some Model", maker: "Maker", input: 0.3, output: 1.2, huggingfaceId: undefined });
  });
  it("tells settings from versions", () => {
    expect(nameParts("Claude Opus 4.5 (High, 32K, 20251101)")).toEqual({ base: "claudeopus45", date: "20251101" });
    expect(nameParts("GPT-4.1 (2025-04-14)")).toEqual({ base: "gpt41", date: "20250414" });
    expect(nameParts("Muse Wonder (Max)")).toEqual({ base: "musewonder", date: "" });
  });
  it("matches a score only when the version is certain", () => {
    const score = (name: string, rating: number): Score => ({ name, rating, votes: 10, date: "2026-12-28" });
    const find = scoreFinder([score("GPT-5.5 (High)", 1500), score("GPT-5.5", 1480), score("DeepSeek-V3 (0324)", 1390), score("GPT-4.1 (2025-04-14)", 1400),
      score("Qwen3-30B-A3B-Instruct (2507)", 1380), score("GPT-4o (2024-05-13)", 1300), score("GPT-4o (2024-08-06)", 1310)]);
    expect(find("GPT-5.5")?.rating).toBe(1500);
    expect(find("GPT-5.5 Pro")).toBeUndefined();
    expect(find("DeepSeek V3")).toBeUndefined();
    expect(find("DeepSeek V3 0324")?.rating).toBe(1390);
    expect(find("GPT-4.1")?.rating).toBe(1400);
    expect(find("Qwen3 30B A3B Instruct 2507")?.rating).toBe(1380);
    expect(find("GPT-4o")).toBeUndefined();
    expect(find("GPT-4o (2024-08-06)")?.rating).toBe(1310);
  });

  const row = (name: string, more: Partial<PriceRow> = {}): PriceRow => ({ key: name, name, maker: "Maker", input: 1, output: 1, context: 1, releasedAt: "2026-12-01T00:00:00Z", open: false, ...more });
  it("picks the best, the best value and the best open one", () => {
    const rows = [row("Top", { score: 1500, input: 10, output: 50 }), row("Close", { score: 1460, output: 2 }), row("Cheap", { score: 1449, output: 0.1 }), row("Open", { score: 1400, open: true }), row("Unknown", { output: 0.01 })];
    const top = highlights(rows)!;
    expect([top.best.name, top.value.name, top.open?.name]).toEqual(["Top", "Close", "Open"]);
    expect(highlights([row("Unknown")])).toBeNull();
    expect(filterPrices(rows, { sort: "price" })[0]!.name).toBe("Unknown");
    expect(filterPrices(rows, { sort: "score", open: true }).map(({ name }) => name)).toEqual(["Open"]);
    expect(filterPrices(rows, { sort: "score", q: "maker clo" }).map(({ name }) => name)).toEqual(["Close"]);
  });
  it("compares today's price with the one 30 days ago", () => {
    const today = "2026-12-30T10:00:00.000Z";
    const at = (day: string, price: number): PastPrice => ({ at: `${day}T10:00:00.000Z`, input: price, output: price });
    const changes = priceChanges([row("Cheaper"), row("Dearer"), row("Back again"), row("Long ago"), row("Same"), row("Tiny"), row("Unknown")], new Map([
      ["Cheaper", [at("2026-10-01", 4), at("2026-11-20", 2), at("2026-12-20", 1)]],
      ["Dearer", [at("2026-12-10", 0.8), at("2026-12-30", 1)]],
      ["Back again", [at("2026-11-01", 1), at("2026-12-10", 3), at("2026-12-12", 1)]],
      ["Long ago", [at("2026-10-01", 4), at("2026-11-01", 1)]],
      ["Same", [at("2026-11-01", 1)]],
      ["Tiny", [at("2026-11-01", 1.005), at("2026-12-12", 1)]],
    ]), today);
    expect(changes.map(({ name, share }) => [name, percent(share)])).toEqual([["Cheaper", "−50%"], ["Dearer", "+25%"]]);
    expect(changes[0]!.points).toHaveLength(4);
    expect(changes[0]!.points.at(-1)).toEqual({ date: today, value: answersCost({ input: 1, output: 1 }) });
    // Changed today: the last change is already today's point.
    expect(changes[1]!.points).toHaveLength(2);
    expect(pricePoints([at("2026-12-01", 1)], today)).toEqual([]);
    expect([percent(-0.9999), percent(4), percent(0.5)]).toEqual(["−99%", "5× the price", "+50%"]);
  });
  it("writes prices and addresses", () => {
    expect(answersCost({ input: 10, output: 50 })).toBeCloseTo(28);
    expect([28, 1234.5, 0.4, 0.035, 0.0049, 0].map(formatUsd)).toEqual(["$28.00", "$1,235", "$0.40", "$0.035", "$0.0049", "$0.00"]);
    expect(parsePriceFilters({ q: " gpt ", open: "1", sort: "nonsense" })).toEqual({ q: "gpt", open: true, all: undefined, sort: "score" });
    expect(pricesPath({ q: "a b", sort: "price" })).toBe("/prices?q=a+b&sort=price");
  });
});

describe("follow", () => {
  const item = (metric: number, id = "a") => ({ id, metric });
  it("starts counting at the first look and reports a jump once", () => {
    const first = afterCheck(EMPTY, [item(1000)], 1);
    expect(first.jumped).toEqual([]);
    expect(afterCheck(first, [item(1099)], 2).jumped).toEqual([]);
    const jumped = afterCheck(first, [item(1100)], 2);
    expect(jumped.jumped).toEqual(["a"]);
    // Still counted from the first look, however often it is checked.
    expect(afterCheck(jumped, [item(1150)], 3)).toMatchObject({ jumped: ["a"], seen: { a: [1000, 1] } });
    expect(afterCheck(afterLook([item(1150)], 4), [item(1160)], 5).jumped).toEqual([]);
  });
  it("ignores a few clicks, forgets removed items and survives bad storage", () => {
    expect(isJump({ ...EMPTY, seen: { a: [10, 1] } }, item(25))).toBe(false);
    expect(afterCheck({ ...EMPTY, seen: { b: [1, 1] } }, [item(5)], 2).seen).toEqual({ a: [5, 2] });
    for (const bad of ["", "{}", "null", '{"seen":{"a":"x"},"jumped":[]}x']) expect(parseFollow(bad)).toEqual(EMPTY);
    expect(isDue(EMPTY, [], 1e12)).toBe(false);
    expect(isDue(EMPTY, ["a"], 1)).toBe(true);
  });
});

describe("stack finder", () => {
  it("has useful advice for every combination of answers", () => {
    const [goal, code, level, where] = QUESTIONS;
    for (const g of goal.options) for (const c of code.options) for (const l of level.options) for (const w of where.options) {
      const answers: Answers = { goal: g.id, code: c.id, level: l.id, where: w.id };
      const { picks, links } = findStack(answers);
      const ids = picks.map(({ framework }) => framework);
      expect(picks.length, JSON.stringify(answers)).toBeGreaterThan(0);
      expect(picks.length).toBeLessThanOrEqual(5);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.every((id) => FRAMEWORK_GUIDES[id])).toBe(true);
      expect(links.every(({ href }) => !href.startsWith("/best/") || findBest(href.slice(6)))).toBe(true);
    }
  });
  it("reads answers only when all are known", () => {
    expect(parseAnswers({ goal: "agent", code: "python", level: "new", where: "cloud" })).toEqual({ goal: "agent", code: "python", level: "new", where: "cloud" });
    expect(parseAnswers({ goal: "agent", code: "python", level: "new" })).toBeNull();
    expect(parseAnswers({ goal: "agent", code: "cobol", level: "new", where: "cloud" })).toBeNull();
  });
});

describe("ask", () => {
  it("finds what a question is about", () => {
    expect(cleanQuestion("  a \n b ")).toBe("a b");
    expect(cleanQuestion(["x"])).toBe("");
    expect(keywords("What is the best model for speech in Hindi?")).toEqual(["speech", "hindi"]);
    expect(topicsIn("agents that read my PDFs")).toEqual(["agents", "rag"]);
    expect(asksPrice(EXAMPLES[3]!)).toBe(true);
    const paths = (question: string) => guidesFor(question).map(({ path }) => path);
    expect(paths(EXAMPLES[0]!)).toContain("/best/models-for-coding");
    expect(paths(EXAMPLES[2]!)).toEqual(expect.arrayContaining(["/frameworks/ollama", "/frameworks/vllm"]));
    expect(paths("weather tomorrow")).toEqual([]);
  });
  it("moves on to the next model when one hangs", async () => {
    vi.stubEnv("MONGODB_URI", "mongodb://127.0.0.1/test");
    vi.stubEnv("LLM_PROVIDER", "gemini");
    vi.stubEnv("LLM_MODEL", "");
    vi.stubEnv("GEMINI_API_KEY", "key");
    const asked: string[] = [];
    vi.stubGlobal("fetch", (url: string, { signal }: RequestInit) => {
      asked.push(url.split("/").pop()!);
      if (asked.length === 1) return new Promise((_, reject) => signal!.addEventListener("abort", () => reject(signal!.reason)));
      return Promise.resolve(Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"answer":"Use Ollama [1]."}' }] } }] }));
    });
    const reply = await getLlm({ quick: true })!.complete({ system: "", prompt: "", schema: {}, timeoutMs: 50 });
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    expect(readAnswer(reply.json, 1)).toBe("Use Ollama [1].");
    expect(asked).toEqual(["gemini-flash-lite-latest:generateContent", "gemini-3.1-flash-lite:generateContent"]);
  });
  it("keeps only source numbers that exist", () => {
    expect(readAnswer({ answer: "Use Ollama [1, 9]. It is easy [12]." }, 3)).toBe("Use Ollama [1]. It is easy.");
    expect(() => readAnswer({ text: "no" }, 3)).toThrow();
  });
});

describe("posts", () => {
  const items: PostItem[] = [
    { type: "model", title: "Qwen4 <Coder> & friends with a remarkably long name that goes on", slug: "qwen", growth: 12_345 },
    { type: "paper", title: "Über-lange Überschrift 🚀 über sparsames Routing für Sprachmodelle", slug: "paper", growth: 1 },
    { type: "repo", title: "tool", slug: "tool", growth: 999 },
  ];
  it("fits each network", () => {
    const { text, facets } = blueskyPost(items);
    expect(lengthOf(text)).toBeLessThanOrEqual(300);
    const bytes = new TextEncoder().encode(text);
    const linked = facets.map(({ index }) => new TextDecoder().decode(bytes.slice(index.byteStart, index.byteEnd)));
    expect(linked[1]).toMatch(/^Über-lange.*…$/);
    expect(linked[2]).toBe("tool");
    expect(facets[2]!.features[0]!.uri).toMatch(/\/repos\/tool$/);
    expect(lengthOf(mastodonText(items).replace(/https?:\S+/g, "x".repeat(23)))).toBeLessThanOrEqual(500);
    expect(telegramHtml(items)).toContain("Qwen4 &lt;Coder&gt; &amp; friends");
    expect(text).toContain("+1 upvote this week");
  });
});

describe("with a database", () => {
  let server: MongoMemoryServer;
  const now = new Date("2026-12-20T15:00:00Z");
  beforeAll(async () => {
    server = await MongoMemoryServer.create();
    await connectDb(server.getUri("test"));
    await ensureIndexes();
    const { items, history } = buildSample(now);
    await Item.insertMany(items);
    await DailyHistory.insertMany(history);
  });
  afterAll(async () => {
    await disconnectDb();
    await server?.stop();
  });

  it("reports the month and leaves past ones alone", async () => {
    expect(monthRange("2026-12")).toEqual({ start: new Date("2026-12-01"), end: new Date("2027-01-01") });
    for (const bad of ["2026-13", "2026-1", "x"]) expect(monthRange(bad)).toBeNull();
    expect(monthName("2026-12")).toBe("December 2026");
    expect(await saveMonthly(now)).toBeGreaterThan(3);
    // Done today already, but the last day of a month always counts.
    expect(await saveMonthly(new Date(now.getTime() + 3_600_000))).toBeNull();
    const report = (await getMonthly("2026-12", now))!;
    expect(report).toMatchObject({ current: true, since: new Date("2026-12-01") });
    expect(report.topics.length).toBeGreaterThan(0);
    expect(report.topics.length).toBeLessThanOrEqual(6);
    const repos = report.entries.filter(({ type }) => type === "repo").map(({ growth }) => growth);
    expect(repos).toEqual([...repos].sort((a, b) => b - a));

    // Something from this month counts from zero, something older from the end of last month.
    const item = await Item.findOne({ type: "repo", publishedAt: { $lt: new Date("2026-12-01") }, _id: { $in: report.entries.map(({ id }) => id) } }).lean();
    const [before, during] = await Promise.all(["2026-11", "2026-12"].map((month) => DailyHistory.findOne({ itemId: item!._id, month }).lean()));
    expect(report.entries.find(({ id }) => id === String(item!._id))!.growth).toBe(during!.days["20"]! - before!.days["30"]!);
    const fresh = await Item.findOne({ type: "paper", publishedAt: { $gte: new Date("2026-12-01") }, _id: { $in: report.entries.map(({ id }) => id) } }).lean();
    expect(report.entries.find(({ id }) => id === String(fresh!._id))!.growth).toBe(fresh!.metrics!.upvotes);

    expect(await saveMonthly(new Date("2027-01-02T00:00:00Z"))).toBe(0);
    expect(await MonthlyReport.countDocuments()).toBe(1);
    expect((await getMonths()).map(({ month }) => month)).toEqual([monthOf(now)]);
    expect(await getMonthly("2020-01")).toBeNull();
  });

  it("stores prices, links them to pages and keeps old scores when new ones are missing", async () => {
    const price = (index: number): Price => ({ key: `m/${index}`, name: `Model ${index}`, maker: "M", input: 1, output: index + 1, context: 1000, releasedAt: now, ...(index < 2 && { huggingfaceId: "sample-northlight/Router-8B-Instruct" }) });
    const prices = Array.from({ length: 60 }, (_, index) => price(index));
    const overall: Score[] = [{ name: "Model 1 (High)", rating: 1499.6, votes: 5, date: "2026-12-19" }];
    await expect(storePrices(prices.slice(0, 5), null, now)).rejects.toThrow(/only 5/);
    expect(await storePrices(prices, { overall, coding: overall }, now)).toEqual({ prices: 60, scored: 1, changed: 0 });
    const later = new Date(now.getTime() + 1000);
    await storePrices(prices.slice(0, 55), null, later);
    expect(await ModelPrice.countDocuments()).toBe(55);
    const list = await getPrices();
    expect(list.rows.find(({ key }) => key === "m/1")).toMatchObject({ score: 1500, codingScore: 1500, open: true, slug: expect.stringContaining("router") });
    expect(list).toMatchObject({ updatedAt: later.toISOString(), scoredAt: "2026-12-19T00:00:00.000Z" });
    // The cheaper of two offers.
    expect(await getCosts(["sample-northlight/Router-8B-Instruct", "x/y"])).toEqual({ "sample-northlight/Router-8B-Instruct": { key: "m/0", input: 1, output: 1, score: undefined, points: [] } });
    await storePrices(prices, { overall: [{ ...overall[0]!, name: "Other" }], coding: [] }, later);
    expect((await getPrices()).rows.some(({ score }) => score)).toBe(false);
  });

  it("remembers every price change once", async () => {
    await Promise.all([ModelPrice.deleteMany(), PriceHistory.deleteMany()]);
    const day = (n: number) => new Date(now.getTime() + n * 86_400_000);
    const list = (first: number): Price[] => Array.from({ length: 50 }, (_, index) => ({ key: `h/${index}`, name: `Model ${index}`, maker: "M", input: index ? 1 : first, output: 1, context: 1000, releasedAt: now, huggingfaceId: `h/${index}` }));
    await storePrices(list(2), null, day(0));
    // As on the live site: a list from yesterday, but no history yet.
    await PriceHistory.deleteMany();
    expect((await getPrices())).toMatchObject({ changes: [], since: undefined });
    expect(await storePrices(list(1), null, day(1))).toMatchObject({ changed: 1 });
    expect(await storePrices(list(1), null, day(2))).toMatchObject({ changed: 0 });
    expect((await PriceHistory.findOne({ key: "h/0" }).lean())!.prices).toEqual([{ at: day(0), input: 2, output: 1 }, { at: day(1), input: 1, output: 1 }]);
    expect((await PriceHistory.findOne({ key: "h/1" }).lean())!.prices).toHaveLength(1);
    const { changes, since } = await getPrices();
    expect(since).toBe(day(0).toISOString());
    expect(changes).toMatchObject([{ key: "h/0", points: [{ date: day(0).toISOString() }, { date: day(1).toISOString() }, { date: day(2).toISOString() }] }]);
    expect((await getCosts(["h/0"]))["h/0"]!.points).toHaveLength(3);
  });

  it("finds items that share words with a question", async () => {
    const found = await findByWords(["speech", "recognition"], 5);
    expect(found.map(({ title }) => title)).toContain("Stream-ASR-Base");
    expect(await findByWords([], 5)).toEqual([]);
    expect(await findByWords(['"-x', "zzzz"], 5)).toEqual([]);
  });

  it("posts once a day per network, tries again only after a refusal, and doesn't repeat items", async () => {
    const good: Network = { name: "good", send: vi.fn(async () => {}) };
    const refusing: Network = { name: "refusing", send: vi.fn(async () => { throw new HttpError(401, "https://example.com"); }) };
    const silent: Network = { name: "silent", send: vi.fn(async () => { throw new Error("timeout"); }) };
    const networks = [refusing, silent, good];
    expect(await postDaily(networks, new Date("2026-12-20T09:00:00Z"))).toEqual({});
    expect(await postDaily(networks, now)).toEqual({ refusing: "failed: HTTP 401 from example.com", silent: "failed: no answer", good: "posted" });
    await postDaily(networks, new Date("2026-12-20T17:00:00Z"));
    expect([refusing, silent, good].map(({ send }) => vi.mocked(send).mock.calls.length)).toEqual([2, 1, 1]);

    const posted = (await SocialPost.findOne({ network: "good" }).lean())!.itemIds;
    expect(posted.length).toBe((await pickItems()).length);
    await postDaily([good], new Date("2026-12-21T15:00:00Z"));
    const next = (await SocialPost.findOne({ network: "good", day: "2026-12-21" }).lean())!.itemIds.map(String);
    expect(posted.some((id) => next.includes(String(id)))).toBe(false);
  });
});
