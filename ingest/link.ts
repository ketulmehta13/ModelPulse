import type { Types } from "mongoose";
import { Item } from "../lib/models";

const MAX_LINKS = 20;

interface Links {
  paperId?: Types.ObjectId;
  modelIds: Types.ObjectId[];
  repoIds: Types.ObjectId[];
}

const ids = (list: Types.ObjectId[] | undefined) => (list ?? []).map(String).join();
const same = (a: Partial<Links> | undefined, b: Links) =>
  String(a?.paperId ?? "") === String(b.paperId ?? "") && ids(a?.modelIds) === ids(b.modelIds) && ids(a?.repoIds) === ids(b.repoIds);

/** Models often cite older methods too. The newest id is the best guess for their own paper. */
const paperOf = (item: { arxivIds: string[] }) => [...item.arxivIds].sort().at(-1);

/** Papers that stored models and repos point to but we don't have, newest first. */
export async function missingPaperIds(limit = 100): Promise<string[]> {
  const citing = await Item.find({ status: "active", "arxivIds.0": { $exists: true } }).select("arxivIds").lean();
  const wanted = new Set(citing.flatMap((item) => paperOf(item) ?? []).filter((id) => /^\d{4}\.\d{4,5}$/.test(id)));
  const known = await Item.distinct("sourceId", { source: "arxiv", sourceId: { $in: [...wanted] } });
  for (const id of known) wanted.delete(id);
  return [...wanted].sort().reverse().slice(0, limit);
}

/**
 * Connects models and repos to their paper, and to each other through it.
 * Works from everything stored, so a link also appears when the paper arrives later.
 * Returns how many items changed.
 */
export async function linkItems(): Promise<number> {
  const items = await Item.find({
    status: { $ne: "hidden" },
    $or: [
      { "arxivIds.0": { $exists: true } },
      { "links.paperId": { $exists: true } },
      { "links.modelIds.0": { $exists: true } },
      { "links.repoIds.0": { $exists: true } },
    ],
  })
    .select("type arxivIds links metrics.likes metrics.stars")
    .lean();

  const wanted = [...new Set(items.flatMap((item) => paperOf(item) ?? []))];
  const papers = await Item.find({ type: "paper", source: "arxiv", status: { $ne: "hidden" }, sourceId: { $in: wanted } })
    .select("sourceId links")
    .lean();

  const popularity = (item: (typeof items)[number]) => (item.metrics?.likes ?? 0) + (item.metrics?.stars ?? 0);
  const members = items
    .filter((item) => item.type !== "paper")
    .sort((a, b) => popularity(b) - popularity(a) || String(a._id).localeCompare(String(b._id)));

  const target = new Map<string, Links>();
  for (const paper of papers) {
    const group = members.filter((item) => paperOf(item) === paper.sourceId);
    const linksFor = (self?: Types.ObjectId): Pick<Links, "modelIds" | "repoIds"> => {
      const others = (type: string) =>
        group.filter((i) => i.type === type && !(self && i._id.equals(self))).slice(0, MAX_LINKS).map((i) => i._id);
      return { modelIds: others("model"), repoIds: others("repo") };
    };
    target.set(String(paper._id), linksFor());
    for (const item of group) target.set(String(item._id), { paperId: paper._id, ...linksFor(item._id) });
  }

  // Items missing from `target` lost their paper, so their links are cleared.
  const all = new Map([...items, ...papers].map((item) => [String(item._id), item]));
  const changes = [...all.values()].flatMap((item) => {
    const next = target.get(String(item._id)) ?? { modelIds: [], repoIds: [] };
    if (same(item.links as Partial<Links> | undefined, next)) return [];
    return { updateOne: { filter: { _id: item._id }, update: { $set: { links: next } } } };
  });
  if (changes.length) await Item.bulkWrite(changes, { ordered: false });
  return changes.length;
}
