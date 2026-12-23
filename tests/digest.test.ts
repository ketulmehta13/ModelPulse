import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { saveDigest } from "@/ingest/digest";
import { connectDb, disconnectDb } from "@/lib/db";
import { Digest, ensureIndexes, Item } from "@/lib/models";
import { getDigest, getDigestWeeks } from "@/lib/queries";
import { weekDays, weekOf } from "@/lib/week";
import { buildSample } from "@/scripts/build-sample";

describe("weeks", () => {
  it.each([
    ["2026-12-23T12:00:00Z", "2026-52"],
    ["2027-01-03T23:59:59Z", "2026-53"], // Sunday, still the old year's week
    ["2027-01-04T00:00:00Z", "2027-01"],
    ["2024-12-30T00:00:00Z", "2025-01"], // Monday, already the new year's week
  ])("%s is in week %s", (date, week) => expect(weekOf(new Date(date))).toBe(week));
  it("gives the days of a week and rejects weeks that don't exist", () => {
    expect(weekDays("2026-52")).toEqual({ monday: new Date("2026-12-21"), sunday: new Date("2026-12-27") });
    expect(weekDays("2026-53")).not.toBeNull();
    for (const bad of ["2027-53", "2026-00", "2026-54", "2026-5", "latest"]) expect(weekDays(bad)).toBeNull();
  });
});

describe("digest", () => {
  let server: MongoMemoryServer;
  beforeAll(async () => {
    server = await MongoMemoryServer.create();
    await connectDb(server.getUri("test"));
    await ensureIndexes();
    await Item.insertMany(buildSample().items);
  });
  afterAll(async () => {
    await disconnectDb();
    await server?.stop();
  });
  const lastWeek = new Date("2026-12-20T20:00:00Z");
  const thisWeek = new Date("2026-12-21T04:00:00Z");

  const saved = (entries: { id: string; growth: number }[]) => entries.map(({ id, growth }) => [id, growth]);

  it("lists summarised items by growth, and leaves past weeks alone", async () => {
    await saveDigest(lastWeek);
    const before = (await getDigest("2026-51", thisWeek))!;
    const models = before.entries.filter((entry) => entry.type === "model");
    expect(models.length).toBeGreaterThan(1);
    expect(models.length).toBeLessThanOrEqual(10);
    expect(models.map((m) => m.growth)).toEqual(models.map((m) => m.growth).sort((a, b) => b - a));
    expect(await Item.countDocuments({ _id: { $in: before.entries.map((e) => e.id) }, ai: { $exists: false } })).toBe(0);

    await Item.updateOne({ _id: models.at(-1)!.id }, { "trend.delta7d": 1_000_000 });
    await saveDigest(thisWeek);
    await saveDigest(thisWeek);
    expect((await getDigest("2026-52", thisWeek))!.entries[0]!.id).toBe(models.at(-1)!.id);
    expect(saved((await getDigest("2026-51", thisWeek))!.entries)).toEqual(saved(before.entries));
    expect((await getDigestWeeks()).map((d) => d.week)).toEqual(["2026-52", "2026-51"]);
  });

  it("links to the weeks next to it, and drops hidden items", async () => {
    const digest = (await getDigest("2026-51", thisWeek))!;
    expect(digest).toMatchObject({ newer: "2026-52", older: undefined, current: false });
    expect((await getDigest("2026-52", thisWeek))!).toMatchObject({ newer: undefined, older: "2026-51", current: true });
    await Item.updateOne({ _id: digest.entries[0]!.id }, { status: "hidden" });
    expect((await getDigest("2026-51", thisWeek))!.entries).toHaveLength(digest.entries.length - 1);
    expect(await getDigest("2020-01")).toBeNull();
  });

  it("saves nothing when nothing grew", async () => {
    await Item.updateMany({}, { "trend.delta7d": 0 });
    expect(await saveDigest(new Date("2027-01-05"))).toBe(0);
    expect(await Digest.countDocuments({ week: "2027-01" })).toBe(0);
  });
});
