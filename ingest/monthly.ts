import type { Types } from "mongoose";
import { AI_TAGS, DAY_MS, ITEM_TYPES } from "../lib/constants";
import { FRAMEWORK_REPOS, LANGUAGES } from "../lib/frameworks";
import { DailyHistory, Item, MonthlyReport } from "../lib/models";
import { monthOf, monthRange } from "../lib/month";

const PER_TYPE = 10;
/** Reads the whole month's history, so once a day is enough. On the last day every run counts. */
const EVERY_MS = 20 * 3_600_000;

type Ends = { _id: Types.ObjectId; first: number; last: number; firstDay: string };

/** Each item's first and last number in a month. */
const endsOf = (month: string) => DailyHistory.aggregate<Ends>([
  { $match: { month } },
  { $project: { itemId: 1, days: { $sortArray: { input: { $objectToArray: "$days" }, sortBy: { k: 1 } } } } },
  { $project: { _id: "$itemId", first: { $first: "$days.v" }, last: { $last: "$days.v" }, firstDay: { $first: "$days.k" } } },
]);

/** Saves this month's fastest growers and what was new. Returns how many growers, or null when it was done recently. */
export async function saveMonthly(now: Date): Promise<number | null> {
  const month = monthOf(now);
  const { start, end } = monthRange(month)!;
  const lastDay = end.getTime() - now.getTime() <= DAY_MS;
  const saved = await MonthlyReport.findOne({ month }).select("updatedAt").lean();
  if (saved && !lastDay && now.getTime() - saved.updatedAt.getTime() < EVERY_MS) return null;

  const [rows, before] = await Promise.all([endsOf(month), endsOf(monthOf(new Date(start.getTime() - DAY_MS)))]);
  if (!rows.length) return 0;
  const startedAt = new Map(before.map(({ _id, last }) => [String(_id), last]));
  const items = new Map((await Item.find({ status: "active", "ai.summary": { $exists: true } }).select("type publishedAt").lean())
    .map((item) => [String(item._id), item]));
  const grown = rows.flatMap(({ _id, first, last }) => {
    const item = items.get(String(_id));
    if (!item) return [];
    // Something published this month started at zero. Anything older counts from the end of last month, or from the day we found it.
    const from = item.publishedAt >= start ? 0 : startedAt.get(String(_id)) ?? first;
    return last > from ? [{ itemId: _id, type: item.type, growth: last - from }] : [];
  }).sort((a, b) => b.growth - a.growth);
  const entries = ITEM_TYPES.flatMap((type) => grown.filter((entry) => entry.type === type).slice(0, PER_TYPE).map(({ itemId, growth }) => ({ itemId, growth })));
  if (!entries.length) return 0;

  const isNew = { status: { $ne: "hidden" as const }, publishedAt: { $gte: start, $lt: end }, sourceId: { $nin: FRAMEWORK_REPOS } };
  const [found, topics, languages] = await Promise.all([
    Promise.all(ITEM_TYPES.map(async (type) => ({ type, count: await Item.countDocuments({ ...isNew, type }) }))),
    // Nearly every model here is open, so that tag says nothing about the month.
    Promise.all(AI_TAGS.filter((tag) => tag !== "open-weights").map(async (tag) => ({ tag, count: await Item.countDocuments({ ...isNew, aiTags: tag }) }))),
    Promise.all(LANGUAGES.map(async ({ name }) => ({ name, count: await Item.countDocuments({ ...isNew, type: "repo", stack: name.toLowerCase() }) }))),
  ]);
  const top = <T extends { count: number }>(list: T[]) => list.filter(({ count }) => count > 0).sort((a, b) => b.count - a.count).slice(0, 6);
  const first = before.length ? "01" : rows.reduce((day, row) => (row.firstDay < day ? row.firstDay : day), "31");
  await MonthlyReport.updateOne({ month }, {
    $set: { entries, found, topics: top(topics), languages: top(languages), since: new Date(`${month}-${first}T00:00:00Z`), updatedAt: now },
  }, { upsert: true });
  return entries.length;
}
