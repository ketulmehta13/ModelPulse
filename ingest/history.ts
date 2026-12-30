import type { Types } from "mongoose";
import { DAY_MS } from "../lib/constants";
import { DailyHistory, Item, MetricSnapshot } from "../lib/models";
import { MAIN_METRIC } from "../lib/scoring";

const midnight = (date: Date) => Math.floor(date.getTime() / DAY_MS) * DAY_MS;

/** Where to continue: the newest saved day, or the oldest snapshot on the very first run. */
async function firstDay(): Promise<Date | undefined> {
  const saved = await DailyHistory.findOne().sort({ lastDay: -1 }).select("lastDay").lean();
  return saved?.lastDay ?? (await MetricSnapshot.findOne().sort({ at: 1 }).select("at").lean())?.at;
}

/**
 * Copies each day's last snapshot into the history that is kept for good. The newest saved day is always
 * done again, because it may have ended, or been cut short, since. So after a failed run the next one fills
 * the gap, as long as the snapshots still exist. Returns how many daily values were written.
 */
export async function recordHistory(now: Date): Promise<number> {
  const from = await firstDay();
  if (!from) return 0;
  const types = new Map((await Item.find().select("type").lean()).map((item) => [String(item._id), item.type]));

  let written = 0;
  // Oldest first, one day at a time: that keeps memory use low and makes an interrupted run safe to continue.
  for (let day = midnight(from); day <= now.getTime(); day += DAY_MS) {
    const date = new Date(day);
    const [month, dayOfMonth] = [date.toISOString().slice(0, 7), date.toISOString().slice(8, 10)];
    const rows = await MetricSnapshot.aggregate<{ _id: Types.ObjectId; last: Record<string, number> }>([
      { $match: { at: { $gte: date, $lt: new Date(day + DAY_MS), $lte: now } } },
      {
        $group: {
          _id: "$itemId",
          last: { $bottom: { sortBy: { at: 1 }, output: { likes: "$likes", stars: "$stars", upvotes: "$upvotes" } } },
        },
      },
    ]);
    const changes = rows.flatMap(({ _id, last }) => {
      const type = types.get(String(_id));
      return type ? [{
        updateOne: {
          filter: { itemId: _id, month },
          update: { $set: { [`days.${dayOfMonth}`]: last[MAIN_METRIC[type]] ?? 0, lastDay: date } },
          upsert: true,
        },
      }] : [];
    });
    if (changes.length) await DailyHistory.bulkWrite(changes, { ordered: false });
    written += changes.length;
  }
  return written;
}
