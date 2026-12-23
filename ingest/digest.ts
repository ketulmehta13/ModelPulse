import { ITEM_TYPES } from "../lib/constants";
import { Digest, Item } from "../lib/models";
import { weekOf } from "../lib/week";

const PER_TYPE = 10;

/** Saves this week's fastest-growing items that have a summary. Returns how many. */
export async function saveDigest(now: Date): Promise<number> {
  const top = await Promise.all(ITEM_TYPES.map((type) =>
    Item.find({ type, status: "active", "ai.summary": { $exists: true }, "trend.delta7d": { $gt: 0 } })
      .sort({ "trend.delta7d": -1, _id: -1 }).limit(PER_TYPE).select("trend").lean(),
  ));
  const entries = top.flat().map(({ _id, trend }) => ({ itemId: _id, growth: trend?.delta7d ?? 0 }));
  if (entries.length) await Digest.updateOne({ week: weekOf(now) }, { $set: { entries, updatedAt: now } }, { upsert: true });
  return entries.length;
}
