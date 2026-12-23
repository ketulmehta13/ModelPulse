import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { huggingfaceModels } from "@/ingest/adapters/huggingface-models";
import { runPipeline } from "@/ingest/pipeline";
import type { Adapter } from "@/ingest/types";
import { DAY_MS } from "@/lib/constants";
import { connectDb, disconnectDb } from "@/lib/db";
import { ensureIndexes, IngestRun, Item } from "@/lib/models";
import { labelled, unlabelled } from "./fixtures/hf-models";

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
  vi.spyOn(console, "warn").mockImplementation(() => {});
  await Promise.all([Item.deleteMany({}), IngestRun.deleteMany({})]);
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
      trend: { score: 0 },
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
