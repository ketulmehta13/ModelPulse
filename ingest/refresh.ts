import { FRAMEWORK_REPOS } from "../lib/frameworks";
import { HttpError } from "../lib/http";
import { DAY_MS, type ItemType } from "../lib/constants";
import { Item, type ItemData } from "../lib/models";
import type { QueryFilter } from "mongoose";
import { saveItems } from "./save";
import type { Adapter, NormalizedItem, Refreshed } from "./types";

const AT_ONCE = 8;
/** A little under a day, so that each item is asked for once a day even when runs start late. */
const RECHECK_AFTER_MS = 20 * 3_600_000;

/** Loads each item by its id. One request each: a search for several fails as a whole when one of them is gone. */
export async function lookUp(name: string, ids: string[], load: (id: string) => Promise<unknown>, goneWhen: number[]): Promise<Refreshed> {
  const result: Refreshed = { found: [], gone: [] };
  try {
    for (let i = 0; i < ids.length; i += AT_ONCE) {
      await Promise.all(ids.slice(i, i + AT_ONCE).map(async (id) => {
        try {
          result.found.push({ id, raw: await load(id) });
        } catch (error) {
          if (!(error instanceof HttpError && goneWhen.includes(error.status))) throw error;
          result.gone.push(id);
        }
      }));
    }
  } catch (error) {
    // Such as a used-up limit. What came before it is still good, and the next run asks for the rest.
    console.warn(`${name}: stopped after ${result.found.length + result.gone.length} of ${ids.length}: ${(error as Error).message}`);
  }
  // A rejected key can look as if everything was deleted.
  if (result.gone.length > Math.max(10, ids.length / 4)) {
    console.warn(`${name}: ${result.gone.length} of ${ids.length} seem to be gone, which can't be right. Nothing was marked.`);
    result.gone = [];
  }
  return result;
}

/**
 * What is worth asking for again, per type. Small models and old papers may go stale:
 * their numbers hardly matter to anyone, and there are far too many of them.
 */
const WORTH_IT: { type: ItemType; limit: number; filter: (now: Date) => QueryFilter<ItemData> }[] = [
  { type: "repo", limit: 600, filter: () => ({}) },
  { type: "model", limit: 200, filter: () => ({ $or: [{ "ai.summary": { $exists: true } }, { "metrics.likes": { $gte: 20 } }] }) },
  { type: "paper", limit: 100, filter: (now) => ({ firstSeenAt: { $gte: new Date(now.getTime() - 60 * DAY_MS) }, $or: [{ "ai.summary": { $exists: true } }, { "metrics.upvotes": { $gte: 10 } }] }) },
];

/** A project that moved keeps its page here, under its new name. If the new name has a page already, the old address leads there. */
async function rename(type: ItemType, from: string, { source, sourceId, url, title }: NormalizedItem) {
  const known = await Item.findOne({ source, sourceId }).select("slug").lean();
  if (known) await Item.updateOne({ source, sourceId: from }, { $set: { status: "hidden", movedTo: known.slug } });
  else await Item.updateOne({ type, source, sourceId: from }, { $set: { sourceId, url, title } });
}

/**
 * Asks again for items that the lists no longer return, so their numbers and history stay right.
 * What was deleted at its source leaves the lists at once.
 */
export async function recheckItems(adapters: Adapter[], failed: Set<string>, now: Date): Promise<{ rechecked: number; renamed: number; gone: number }> {
  const counts = { rechecked: 0, renamed: 0, gone: 0 };
  for (const { type, limit, filter } of WORTH_IT) {
    const adapter = adapters.find((a) => a.refresh && a.refreshes === type);
    if (!adapter || failed.has(adapter.source)) continue;
    const due = await Item.find({ type, source: adapter.source, status: "active", lastSeenAt: { $lt: new Date(now.getTime() - RECHECK_AFTER_MS) }, ...filter(now) })
      .sort({ lastSeenAt: 1 }).limit(limit).select("sourceId").lean();
    if (!due.length) continue;
    const { found, gone } = await adapter.refresh!(due.map(({ sourceId }) => sourceId));
    const items: NormalizedItem[] = [];
    for (const { id, raw } of found) {
      let item: NormalizedItem | null = null;
      try {
        item = adapter.normalize(raw);
      } catch (error) {
        console.warn(`${adapter.name}: ${id}: ${(error as Error).message.slice(0, 200)}`);
      }
      if (!item) continue;
      if (item.sourceId !== id) {
        // The site looks these up by the name in lib/frameworks.ts.
        if (FRAMEWORK_REPOS.includes(id)) continue;
        await rename(type, id, item);
        counts.renamed++;
      }
      items.push(item);
    }
    counts.rechecked += (await saveItems([...new Map(items.map((item) => [item.sourceId, item])).values()], now)).updated;
    if (gone.length) counts.gone += (await Item.updateMany({ type, source: adapter.source, sourceId: { $in: gone } }, { $set: { status: "stale", goneAt: now } })).modifiedCount;
  }
  return counts;
}
