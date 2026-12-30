import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ITEM_TYPES } from "@/lib/constants";
import { connectDb, disconnectDb } from "@/lib/db";
import { ensureIndexes, Item, MetricSnapshot } from "@/lib/models";
import { buildSample } from "@/scripts/build-sample";

let server: MongoMemoryServer;
const { items, snapshots } = buildSample();

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  await connectDb(server.getUri("test"));
  await ensureIndexes();
  await Item.insertMany(items);
  await MetricSnapshot.insertMany(snapshots);
});
afterAll(async () => {
  await disconnectDb();
  await server?.stop();
});

describe("models", () => {
  it("stores every sample item: ten of each type and two well-known frameworks", async () => {
    expect(await Item.countDocuments()).toBe(32);
    for (const type of ITEM_TYPES) expect(await Item.countDocuments({ type })).toBe(type === "repo" ? 12 : 10);
  });

  it("rejects a second item with the same source id, or the same slug", async () => {
    const { _id, ...copy } = items[0]!;
    expect(_id).toBeDefined();
    await expect(Item.create({ ...copy, slug: "other" })).rejects.toMatchObject({ code: 11000 });
    await expect(Item.create({ ...copy, sourceId: "other" })).rejects.toMatchObject({ code: 11000 });
  });

  it("rejects tags outside the fixed list and long descriptions", async () => {
    const base = { ...items[0]!, _id: undefined };
    await expect(new Item({ ...base, aiTags: ["crypto"] }).validate()).rejects.toThrow(/aiTags/);
    await expect(new Item({ ...base, description: "x".repeat(301) }).validate()).rejects.toThrow(/description/);
  });

  it("finds items by text", async () => {
    const found = await Item.find({ $text: { $search: "captions" } }).lean();
    expect(found.map((i) => i.title)).toEqual(["live-captions"]);
  });

  it("links models and repos to their paper, both ways", async () => {
    const paper = await Item.findOne({ sourceId: "sample-p-sparse" }).orFail();
    const model = await Item.findOne({ title: "Router-8B-Instruct" }).orFail();
    expect(model.links?.paperId?.equals(paper._id)).toBe(true);
    expect(paper.links?.modelIds).toHaveLength(2);
    expect(paper.links?.repoIds).toHaveLength(1);
  });

  it("expires snapshots after 90 days", async () => {
    const indexes = await MetricSnapshot.collection.indexes();
    expect(indexes.find((i) => i.key.at === 1 && !i.key.itemId)?.expireAfterSeconds).toBe(90 * 86_400);
  });

  it("gives sample items growth that matches their snapshots", async () => {
    const repo = await Item.findOne({ title: "ragkit" }).orFail();
    const [today, yesterday] = await MetricSnapshot.find({ itemId: repo._id }).sort({ at: -1 }).limit(2);
    expect(today!.stars - yesterday!.stars).toBe(repo.trend?.delta24h);
  });
});
