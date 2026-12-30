import type { Types } from "mongoose";
import { DAY_MS } from "../lib/constants";
import { Item, MetricSnapshot } from "../lib/models";
import { growth, MAIN_METRIC, rawScore, scaleByType } from "../lib/scoring";

type Metrics = Record<"likes" | "downloads" | "stars" | "upvotes", number>;

/** Stores today's numbers for everything seen in this run. Items with only zeros add nothing. */
export async function snapshotMetrics(now: Date): Promise<number> {
  const items = await Item.find({ lastSeenAt: now }).select("metrics").lean();
  const rows = items.flatMap(({ _id, metrics }) => {
    const { likes = 0, downloads = 0, stars = 0, upvotes = 0 } = metrics ?? {};
    return likes || downloads || stars || upvotes ? [{ itemId: _id, at: now, likes, downloads, stars, upvotes }] : [];
  });
  if (rows.length) await MetricSnapshot.insertMany(rows);
  return rows.length;
}

/** One snapshot per item from a time range: the first or the last one. */
async function pick(which: "first" | "last", from: Date, to: Date): Promise<Map<string, Metrics>> {
  const metrics = {
    sortBy: { at: 1 as const },
    output: { likes: "$likes", downloads: "$downloads", stars: "$stars", upvotes: "$upvotes" },
  };
  const rows = await MetricSnapshot.aggregate<{ _id: Types.ObjectId; metrics: Metrics }>([
    { $match: { at: { $gt: from, $lte: to } } },
    { $group: { _id: "$itemId", metrics: which === "first" ? { $top: metrics } : { $bottom: metrics } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.metrics]));
}

/** The numbers at the start of a window or, if we weren't tracking the item yet, the first ones after it. */
async function baselines(windowStart: Date, now: Date): Promise<Map<string, Metrics>> {
  const [before, after] = await Promise.all([
    pick("last", new Date(windowStart.getTime() - 2 * DAY_MS), windowStart),
    pick("first", windowStart, now),
  ]);
  return new Map([...after, ...before]);
}

/** Recalculates growth and score for every active item. Returns how many changed. */
export async function scoreItems(now: Date): Promise<number> {
  const dayStart = new Date(now.getTime() - DAY_MS);
  const weekStart = new Date(now.getTime() - 7 * DAY_MS);
  const [items, dayBase, weekBase] = await Promise.all([
    Item.find({ status: "active" }).select("type metrics trend publishedAt").lean(),
    baselines(dayStart, now),
    baselines(weekStart, now),
  ]);

  const scored = scaleByType(
    items.map((item) => {
      const metric = MAIN_METRIC[item.type];
      const { publishedAt } = item;
      const current = item.metrics?.[metric] ?? 0;
      const since = (windowStart: Date, base: Map<string, Metrics>) =>
        growth({ current, baseline: base.get(String(item._id))?.[metric], publishedAt, windowStart });
      const delta24h = since(dayStart, dayBase);
      const delta7d = since(weekStart, weekBase);
      return { ...item, delta24h, delta7d, raw: rawScore({ delta24h, delta7d, publishedAt, now, total: current }) };
    }),
  );

  const changes = scored
    .filter(({ trend, score, delta24h, delta7d }) =>
      trend?.score !== score || trend.delta24h !== delta24h || trend.delta7d !== delta7d)
    .map(({ _id, score, delta24h, delta7d }) => ({
      updateOne: { filter: { _id }, update: { $set: { trend: { score, delta24h, delta7d } } } },
    }));
  if (changes.length) await Item.bulkWrite(changes, { ordered: false });
  return changes.length;
}
