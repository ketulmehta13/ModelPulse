import { DAY_MS, STALE_AFTER_DAYS, type Source } from "../lib/constants";
import { Item } from "../lib/models";
import { slugFor, slugWithHash } from "../lib/slug";
import { topicsFor } from "../lib/topics";
import { itemKey } from "./dedupe";
import type { NormalizedItem } from "./types";

const sameItems = (items: NormalizedItem[]) => ({
  source: { $in: [...new Set(items.map((i) => i.source))] },
  sourceId: { $in: items.map((i) => i.sourceId) },
});

type Stored = { source: Source; sourceId: string; ai?: { generatedAt?: Date } | null };

/** Slugs for items not stored yet. Stored items keep theirs, so URLs never change. */
async function newSlugs(items: NormalizedItem[], stored: Map<string, Stored>): Promise<Map<string, string>> {
  const fresh = items.filter((item) => !stored.has(itemKey(item)));
  const taken = new Set<string>(await Item.distinct("slug", { slug: { $in: fresh.map(slugFor) } }));

  const slugs = new Map<string, string>();
  for (const item of fresh) {
    const plain = slugFor(item);
    const slug = plain && !taken.has(plain) ? plain : slugWithHash(plain, item.source, item.sourceId);
    taken.add(slug);
    slugs.set(itemKey(item), slug);
  }
  return slugs;
}

/** Inserts new items and refreshes known ones. Expects deduped items. */
export async function saveItems(items: NormalizedItem[], now: Date): Promise<{ inserted: number; updated: number }> {
  if (items.length === 0) return { inserted: 0, updated: 0 };
  const known = await Item.find(sameItems(items)).select("source sourceId ai.generatedAt").lean<Stored[]>();
  const stored = new Map(known.map((item) => [itemKey(item), item]));
  const slugs = await newSlugs(items, stored);

  const result = await Item.bulkWrite(
    items.map((item) => {
      const { source, sourceId, metrics, publishedAt, params, ...rest } = item;
      delete rest.githubRepo;
      // Once the AI has chosen tags, keep them.
      const aiTags = stored.get(itemKey(item))?.ai ? [] : topicsFor(item);
      // Leave out what this source doesn't know, so it can't erase what another one stored.
      const details = Object.entries({ ...rest, aiTags }).filter(([, value]) => value !== undefined && value.length > 0);
      return {
        updateOne: {
          filter: { source, sourceId },
          update: {
            $set: {
              ...Object.fromEntries(details),
              ...(params && { params }),
              ...Object.fromEntries(Object.entries(metrics).map(([name, value]) => [`metrics.${name}`, value])),
              lastSeenAt: now,
            },
            $setOnInsert: { slug: slugs.get(itemKey(item)), publishedAt, firstSeenAt: now },
          },
          upsert: true,
        },
      };
    }),
    { ordered: false },
  );

  // Seen again, so no longer stale. Hidden items stay hidden.
  await Item.updateMany({ ...sameItems(items), status: "stale", lastSeenAt: now }, { $set: { status: "active" } });
  return { inserted: result.upsertedCount, updated: result.matchedCount };
}

/** Call only for sources that answered: an outage must not make items stale. */
export async function markStale(sources: Source[], now: Date): Promise<number> {
  const cutoff = new Date(now.getTime() - STALE_AFTER_DAYS * DAY_MS);
  const result = await Item.updateMany(
    { source: { $in: sources }, status: "active", lastSeenAt: { $lt: cutoff } },
    { $set: { status: "stale" } },
  );
  return result.modifiedCount;
}
