import type { Types } from "mongoose";
import { DailyHistory, Item } from "../lib/models";

/**
 * Notes when each repo was first listed and how many stars it had then. Written once and never changed.
 * It comes from the history that is kept for good, so repos found before this existed get theirs too.
 */
export async function noteSpotted(): Promise<number> {
  const repos = await Item.find({ type: "repo", spotted: { $exists: false } }).distinct("_id");
  const firsts = await DailyHistory.aggregate<{ _id: Types.ObjectId; month: string; days: Record<string, number> }>([
    { $match: { itemId: { $in: repos } } },
    { $group: { _id: "$itemId", first: { $top: { sortBy: { month: 1 }, output: { month: "$month", days: "$days" } } } } },
    { $project: { month: "$first.month", days: "$first.days" } },
  ]);
  const changes = firsts.flatMap(({ _id, month, days }) => {
    const [day] = Object.keys(days).sort();
    return day ? [{ updateOne: { filter: { _id }, update: { $set: { spotted: { at: new Date(`${month}-${day}`), stars: days[day]! } } } } }] : [];
  });
  if (changes.length) await Item.bulkWrite(changes, { ordered: false });
  return changes.length;
}
