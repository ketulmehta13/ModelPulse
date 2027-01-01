import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { huggingfaceModels } from "@/ingest/adapters/huggingface-models";
import { correctTopics } from "@/ingest/labels";
import { hideLookalikes } from "@/ingest/lookalikes";
import { lookUp, recheckItems } from "@/ingest/refresh";
import type { Adapter } from "@/ingest/types";
import { DAY_MS } from "@/lib/constants";
import { connectDb, disconnectDb } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { Item } from "@/lib/models";
import { getNewSlug } from "@/lib/queries";
import { checkedTopics } from "@/lib/topics";
import { isIndexable } from "@/lib/visibility";
import { wordsIn } from "@/lib/words";
import { labelled } from "./fixtures/hf-models";

const now = new Date("2026-12-31T12:00:00Z");
const ago = (days: number) => new Date(now.getTime() - days * DAY_MS);
beforeEach(() => void vi.spyOn(console, "warn").mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

describe("checkedTopics", () => {
  const item = { type: "model" as const, title: "Some-7B", sourceId: "a/b", text: "" };
  it("keeps open weights for models, and for papers that release one", () => {
    expect(checkedTopics(["llm"], item)).toEqual(["llm", "open-weights"]);
    expect(checkedTopics(["llm", "open-weights"], { ...item, type: "repo", text: "An open-source security platform." })).toEqual(["llm"]);
    expect(checkedTopics(["open-weights"], { ...item, type: "paper", text: "We study agents." })).toEqual([]);
    expect(checkedTopics(["open-weights"], { ...item, type: "paper", text: "We release the model weights." })).toEqual(["open-weights"]);
  });
  it("calls a model small by its size, not by its compression", () => {
    expect(checkedTopics(["small-model", "open-weights"], { ...item, title: "Big-30B-GGUF", params: 4e9 })).toEqual(["open-weights"]);
    expect(checkedTopics(["small-model", "open-weights"], item)).toEqual(["small-model", "open-weights"]);
    expect(checkedTopics(["small-model"], { ...item, type: "repo", title: "app", text: "Runs small language models on a laptop." })).toEqual(["small-model"]);
  });
  it("uses benchmark and dataset only for the real thing", () => {
    expect(checkedTopics(["benchmark", "open-weights"], item)).toEqual(["open-weights"]);
    expect(checkedTopics(["benchmark"], { ...item, type: "paper", title: "A method", text: "It beats others on every benchmark." })).toEqual([]);
    expect(checkedTopics(["benchmark"], { ...item, type: "paper", title: "A method", text: "We introduce a new benchmark for agents." })).toEqual(["benchmark"]);
    expect(checkedTopics(["benchmark"], { ...item, type: "paper", title: "WebsiteBench" })).toEqual(["benchmark"]);
  });
  it("doesn't call a video model a language model, and is stable", () => {
    const video = { ...item, pipelineTag: "text-to-video" };
    const once = checkedTopics(["llm", "vision"], video);
    expect(once).toEqual(["vision", "open-weights"]);
    expect(checkedTopics(once, video)).toEqual(once);
  });
});

describe("wordsIn", () => {
  it("explains hard words once, in the order of the text", () => {
    expect(wordsIn("It has 25B active parameters, a 1M-token context window and was fine-tuned.").map(({ word }) => word)).toEqual(["Active parameters", "Context window", "Fine-tuning"]);
    expect(wordsIn("A plain sentence about cats.")).toEqual([]);
    expect(wordsIn("agents tokens GPU API LoRA transformer diffusion benchmark")).toHaveLength(6);
  });
});

describe("lookUp", () => {
  it("tells deleted items from other problems", async () => {
    const load = async (id: string) => { if (id === "gone") throw new HttpError(404, "https://x.test/"); return { id }; };
    expect(await lookUp("x", ["a", "gone", "b"], load, [404])).toEqual({ found: [{ id: "a", raw: { id: "a" } }, { id: "b", raw: { id: "b" } }], gone: ["gone"] });
  });
  it("marks nothing when everything seems gone", async () => {
    const ids = Array.from({ length: 40 }, (_, i) => String(i));
    expect(await lookUp("x", ids, async () => { throw new HttpError(401, "https://x.test/"); }, [401])).toEqual({ found: [], gone: [] });
  });
});

describe("stored items", () => {
  let server: MongoMemoryServer;
  beforeAll(async () => {
    server = await MongoMemoryServer.create();
    await connectDb(server.getUri("accuracy"));
  });
  beforeEach(async () => void (await Item.deleteMany({})));
  afterAll(async () => {
    await disconnectDb();
    await server?.stop();
  });
  const add = (type: "model" | "repo", sourceId: string, more: object = {}) => Item.create({
    type, source: type === "model" ? "huggingface" : "github", sourceId, title: sourceId.split("/")[1], slug: sourceId.replace("/", "-"), url: "https://x.test",
    metrics: { likes: 50 }, publishedAt: ago(30), firstSeenAt: ago(5), lastSeenAt: ago(2), ...more,
  });
  const stored = (slug: string) => Item.findOne({ slug }).orFail().lean();

  it("get new numbers and names, and leave the lists when they are gone", async () => {
    await Promise.all([add("model", "org/kept"), add("model", "org/old"), add("model", "org/gone"), add("model", "org/minor", { metrics: { likes: 1 } })]);
    const refresh = vi.fn(async (ids: string[]) => ({
      found: ids.filter((id) => id !== "org/gone").map((id) => ({ id, raw: { ...labelled, id: id.replace("old", "new"), likes: 77 } })), gone: ["org/gone"],
    }));
    const adapter: Adapter = { ...huggingfaceModels, refresh };
    expect(await recheckItems([adapter], new Set(), now)).toEqual({ rechecked: 2, renamed: 1, gone: 1 });
    expect(refresh.mock.calls[0]![0].toSorted()).toEqual(["org/gone", "org/kept", "org/old"]);
    expect(await stored("org-kept")).toMatchObject({ metrics: { likes: 77 }, lastSeenAt: now });
    expect(await stored("org-old")).toMatchObject({ sourceId: "org/new", title: "new", url: "https://huggingface.co/org/new" });
    const gone = await stored("org-gone");
    expect(gone).toMatchObject({ status: "stale", goneAt: now });
    expect(isIndexable({ ...gone, ai: { summary: "Text" } })).toBe(false);
    expect(await recheckItems([adapter], new Set(["huggingface"]), new Date(now.getTime() + 2 * DAY_MS))).toEqual({ rechecked: 0, renamed: 0, gone: 0 });
  });

  it("lead from an old name to the page of the new one", async () => {
    await Promise.all([add("model", "org/old"), add("model", "org/new")]);
    const refresh = async (ids: string[]) => ({ found: ids.map((id) => ({ id, raw: { ...labelled, id: "org/new" } })), gone: [] });
    await recheckItems([{ ...huggingfaceModels, refresh }], new Set(), now);
    expect(await stored("org-old")).toMatchObject({ status: "hidden", movedTo: "org-new" });
    expect(await getNewSlug("model", "org-old")).toBe("org-new");
    expect(await getNewSlug("repo", "org-old")).toBeUndefined();
    await Item.updateOne({ slug: "org-new" }, { status: "hidden" });
    expect(await getNewSlug("model", "org-old")).toBeUndefined();
  });

  it("are hidden when they are made from the look-alike template", async () => {
    await Promise.all([add("repo", "stranger/famous"), add("repo", "honest/tool")]);
    const readme = vi.fn(async (name: string) => (name.startsWith("stranger") ? "![keyword](https://img.shields.io/badge/keyword-famous-7c3aed)" : "![License](https://img.shields.io/badge/license-MIT-green)"));
    expect(await hideLookalikes(now, readme)).toBe(1);
    expect((await stored("stranger-famous")).status).toBe("hidden");
    expect((await stored("honest-tool")).status).toBe("active");
    await hideLookalikes(new Date(now.getTime() + DAY_MS), readme);
    expect(readme).toHaveBeenCalledTimes(2);
  });

  it("get their wrong topics corrected once", async () => {
    await add("repo", "org/app", { aiTags: ["agents", "open-weights"], ai: { summary: "An open-source assistant.", whyItMatters: "x", level: "beginner", model: "m", generatedAt: now, contentHash: "h" } });
    expect(await correctTopics()).toBe(1);
    expect((await stored("org-app")).aiTags).toEqual(["agents"]);
    expect(await correctTopics()).toBe(0);
  });

  it("know which model they were made from", () => {
    const from = (...tags: string[]) => huggingfaceModels.normalize({ ...labelled, tags: ["license:mit", ...tags] });
    expect(from("base_model:Qwen/Qwen4", "base_model:quantized:Qwen/Qwen4")).toMatchObject({ baseModel: "Qwen/Qwen4", baseKind: "quantized" });
    expect(from()).not.toHaveProperty("baseModel");
  });
});
