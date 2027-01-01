import { Types, type QueryFilter } from "mongoose";
import type { BadgeData } from "./badge";
import { BEST_FLOOR, BEST_SHOWN, findBest, withoutCopies } from "./best";
import type { ComparedType } from "./compare";
import { AI_TAGS, DAY_MS, ITEM_TYPES, SPOTTED, type AiTag, type ItemType, type Level } from "./constants";
import { connectDb } from "./db";
import { formatOwners } from "./display";
import { parseTopics } from "./address";
import { windowStart, type Filters } from "./filters";
import { FRAMEWORK_REPOS, FRAMEWORKS, findFramework, findLanguage, frameworkOf, frameworksStarting, storedLanguage, type Framework } from "./frameworks";
import { findComputer, largestModel } from "./hardware";
import { DailyHistory, Digest, Item, MetricSnapshot, ModelPrice, MonthlyReport, PriceHistory, type ItemData } from "./models";
import { monthOf } from "./month";
import { priceChanges, pricePoints, type PastPrice, type PriceList, type PricePoint, type PriceRow } from "./prices";
import { MAIN_METRIC } from "./scoring";
import { wordsIn, type KnownWord } from "./similar";
import { weekOf } from "./week";

export const PAGE_SIZE = 24;
const BY_TREND = { "trend.score": -1, _id: -1 } as const;
const BY_DATE = { publishedAt: -1, _id: -1 } as const;
/** Kept out of the newest lists and out of what is new since a visit: many fresh uploads are tests that nobody has noticed. */
const NOTICED: QueryFilter<ItemData> = { $or: [{ type: { $ne: "model" } }, { "metrics.likes": { $gte: 3 } }] };
const CARD_FIELDS = "type sourceId title slug orgOrAuthors description aiTags metrics trend ai.summary githubRepo stack publishedAt firstSeenAt";

/** Everything a card needs, in plain values that can be sent to the browser. */
export interface CardData {
  id: string;
  type: ItemType;
  title: string;
  slug: string;
  owners: string[];
  text: string;
  tags: AiTag[];
  metric: number;
  delta7d: number;
  /** A paper with public code. */
  code: boolean;
  /** A repo's programming language, when it is one visitors can choose. */
  stack?: string;
  /** ISO date. */
  publishedAt: string;
  /** ISO date: when ModelPulse found it. */
  foundAt: string;
}
export interface CardPage {
  items: CardData[];
  next?: string;
}

export type StoredItem = ItemData & { _id: Types.ObjectId };

/** A repo or paper older than this when we find it is no news. New copies of models come out under their own name. That goes for the well-known frameworks too, which were added by hand. */
const NEWS_DAYS = 90;
const wasNews = ({ type, sourceId, publishedAt, firstSeenAt }: Pick<StoredItem, "type" | "sourceId" | "publishedAt" | "firstSeenAt">) =>
  !FRAMEWORK_REPOS.includes(sourceId) && (type === "model" || firstSeenAt.getTime() - publishedAt.getTime() <= (NEWS_DAYS + 1) * DAY_MS);

function toCard(item: StoredItem): CardData {
  return {
    id: String(item._id),
    type: item.type,
    title: item.title,
    slug: item.slug,
    owners: item.orgOrAuthors.slice(0, 20),
    text: item.ai?.summary ?? item.description,
    tags: [...item.aiTags],
    metric: item.metrics?.[MAIN_METRIC[item.type]] ?? 0,
    delta7d: item.trend?.delta7d ?? 0,
    code: Boolean(item.githubRepo),
    stack: storedLanguage(item.stack)?.name,
    publishedAt: item.publishedAt.toISOString(),
    foundAt: (wasNews(item) ? item.firstSeenAt : item.publishedAt).toISOString(),
  };
}

async function findCards(filter: QueryFilter<ItemData>, limit: number, sort: typeof BY_TREND | typeof BY_DATE = BY_TREND): Promise<CardData[]> {
  await connectDb();
  const items = await Item.find({ status: "active", ...filter }).sort(sort).limit(limit).select(CARD_FIELDS).lean();
  return (items as StoredItem[]).map(toCard);
}

const searchWords = (q: string) => q.split(/\s+/).slice(0, 8);
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * What a search finds, best matches first: that exact name, names with words that start like it ("qwen" finds "Qwen4-35B"),
 * parts of names and owners, and whole words in descriptions. An item can match several.
 */
async function searchGroups(q: string): Promise<QueryFilter<ItemData>[]> {
  const words = searchWords(q);
  const quoted = words.map((word) => `"${word.replace(/["\\]/g, "")}"`).join(" ");
  const textMatches = await Item.find({ $text: { $search: quoted } }).select("_id").limit(500).lean();
  // "llama cpp" is also the name "llama-cpp".
  const exact = new RegExp(`^${words.map(escapeRegex).join("[\\s_.-]+")}$`, "i");
  const starts = words.map((word) => ({ title: new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegex(word)}`, "iu") }));
  const partial = words.map((word) => {
    const pattern = new RegExp(escapeRegex(word), "i");
    return { $or: [{ title: pattern }, { orgOrAuthors: pattern }] };
  });
  return [{ title: exact }, { $and: starts }, { $and: partial }, { _id: { $in: textMatches.map((item) => item._id) } }];
}

/** Words that a mistyped search can be compared with: those in several names, and every well-known framework. */
export async function getSearchWords(): Promise<KnownWord[]> {
  await connectDb();
  const items = await Item.find({ status: "active" }).select("type title orgOrAuthors").lean();
  const counts = new Map<string, number>();
  // Authors of papers are left out: their names would only turn a typing mistake into a person.
  for (const { type, title, orgOrAuthors } of items)
    for (const word of new Set(wordsIn([title, ...(type === "paper" ? [] : orgOrAuthors)].join(" ")))) counts.set(word, (counts.get(word) ?? 0) + 1);
  for (const { name } of FRAMEWORKS) for (const word of wordsIn(name)) counts.set(word, (counts.get(word) ?? 0) + 2);
  return [...counts].filter(([, count]) => count > 1);
}

const inTopics = (topics: string): QueryFilter<ItemData> => ({ aiTags: { $in: parseTopics(topics) } });
/** The same rule as `wasNews`. */
const foundSince = (since: string): QueryFilter<ItemData> => ({
  firstSeenAt: { $gt: new Date(Number(since)) }, sourceId: { $nin: FRAMEWORK_REPOS },
  $or: [{ type: "model" }, { $expr: { $lte: [{ $subtract: ["$firstSeenAt", "$publishedAt"] }, (NEWS_DAYS + 1) * DAY_MS] } }],
});

function withFramework(id: string): QueryFilter<ItemData> {
  // The other well-known frameworks often name each other, but these lists are for new projects.
  if (findFramework(id)) return { type: "repo", frameworks: id, sourceId: { $nin: FRAMEWORK_REPOS } };
  return { type: "repo", sourceId: { $in: FRAMEWORKS.filter(({ group }) => group === id).map(({ repo }) => repo) } };
}

const CURSOR = { trend: /^(\d{1,3}(?:\.\d{1,2})?)_([a-f\d]{24})$/, date: /^(\d{12,13})_([a-f\d]{24})$/ };

/** A search by trending score goes through its groups in turn, so its cursor starts with the group: "1~45.2_<id>". */
const GROUP = /^([0-3])~/;

/** One page of items, by trending score or newest first. The cursor is the last item's score or time, and its id. */
export async function listItems(filters: Filters, cursor?: string, limit = PAGE_SIZE): Promise<CardPage> {
  await connectDb();
  const conditions: QueryFilter<ItemData>[] = [{ status: "active" }];
  if (filters.type) conditions.push({ type: filters.type });
  if (filters.tag) conditions.push({ aiTags: filters.tag });
  if (filters.topics) conditions.push(inTopics(filters.topics));
  if (filters.open) conditions.push({ aiTags: "open-weights" });
  if (filters.code) conditions.push({ type: "paper", githubRepo: { $type: "string" } });
  if (filters.license) conditions.push({ license: filters.license });
  if (filters.window) conditions.push({ publishedAt: { $gte: windowStart(filters.window, new Date()) } });
  const language = findLanguage(filters.stack);
  if (language) conditions.push({ type: "repo", stack: language.name.toLowerCase() });
  if (filters.framework) conditions.push(withFramework(filters.framework));
  const computer = findComputer(filters.fits);
  if (computer) conditions.push({ type: "model", params: { $gt: 0, $lte: largestModel(computer) } });

  const newest = filters.sort === "new";
  if (filters.since) conditions.push(foundSince(filters.since));
  if (newest || filters.since) conditions.push(NOTICED);
  const matches = filters.q ? await searchGroups(filters.q) : [];
  const ranked = matches.length > 0 && !newest;
  if (matches.length && newest) conditions.push({ $or: matches });
  const startGroup = ranked ? Number(GROUP.exec(cursor ?? "")?.[1] ?? 0) : 0;
  const after = CURSOR[newest ? "date" : "trend"].exec((cursor ?? "").replace(GROUP, ""));
  const rest: QueryFilter<ItemData>[] = [];
  if (after) {
    const _id = { $lt: new Types.ObjectId(after[2]) };
    const score = Number(after[1]);
    const time = new Date(score);
    rest.push({
      $or: newest
        ? [{ publishedAt: { $lt: time } }, { publishedAt: time, _id }]
        : [{ "trend.score": { $lt: score } }, { "trend.score": score, _id }],
    });
  }

  const found: { item: StoredItem; group: number }[] = [];
  for (let group = startGroup; group < (ranked ? matches.length : 1) && found.length <= limit; group++) {
    const own = ranked ? [matches[group]!, ...(group ? [{ $nor: matches.slice(0, group) }] : [])] : [];
    const $and = [...conditions, ...own, ...(group === startGroup ? rest : [])];
    const items = (await Item.find({ $and }).sort(newest ? BY_DATE : BY_TREND).limit(limit + 1 - found.length).select(CARD_FIELDS).lean()) as StoredItem[];
    found.push(...items.map((item) => ({ item, group })));
  }
  const items = found.slice(0, limit).map(({ item }) => item);
  const last = items.at(-1);
  const lastGroup = ranked && last ? `${found[items.length - 1]!.group}~` : "";
  return {
    items: items.map(toCard),
    next: found.length > limit && last ? `${lastGroup}${newest ? last.publishedAt.getTime() : (last.trend?.score ?? 0)}_${last._id}` : undefined,
  };
}

export type Suggestion = Pick<CardData, "id" | "type" | "title" | "slug" | "metric"> & { owner: string };

/** A framework's own repo, once ingest has found it. */
export async function getFrameworkCard({ repo }: Pick<Framework, "repo">): Promise<CardData | null> {
  return (await findCards({ source: "github", sourceId: repo }, 1))[0] ?? null;
}

export type SpottedCard = CardData & { spotted: { at: string; stars: number } };
export interface SpottedPage {
  /** The biggest climbs first. */
  items: SpottedCard[];
  /** Every small repo listed long enough ago, and how many of those have doubled. */
  tracked: number;
  doubled: number;
}

/** Repos that were small when we listed them, and how many of those took off. */
export async function getSpotted(limit = 50): Promise<SpottedPage> {
  await connectDb();
  // Ones the source no longer returns still count in the record. Leaving them out would flatter it.
  const small: QueryFilter<ItemData> = {
    type: "repo", status: { $ne: "hidden" }, sourceId: { $nin: FRAMEWORK_REPOS }, "spotted.stars": { $gt: 0, $lt: SPOTTED.below },
  };
  const settled = { ...small, "spotted.at": { $lte: new Date(Date.now() - SPOTTED.afterDays * DAY_MS) } };
  const climbed = { $expr: { $gte: ["$metrics.stars", { $multiply: ["$spotted.stars", SPOTTED.times] }] } };
  const [tracked, doubled, top] = await Promise.all([
    Item.countDocuments(settled),
    Item.countDocuments({ ...settled, ...climbed }),
    Item.aggregate<{ _id: Types.ObjectId }>([
      { $match: { ...small, ...climbed, status: "active", "metrics.stars": { $gte: SPOTTED.now } } },
      { $project: { times: { $divide: ["$metrics.stars", "$spotted.stars"] } } },
      { $sort: { times: -1, _id: -1 } },
      { $limit: limit },
    ]),
  ]);
  const found = (await Item.find({ _id: { $in: top.map(({ _id }) => _id) } }).select(`${CARD_FIELDS} spotted`).lean()) as StoredItem[];
  const cards = new Map(found.map((item) => [String(item._id), { ...toCard(item), spotted: { at: item.spotted!.at.toISOString(), stars: item.spotted!.stars } }]));
  return { items: top.flatMap(({ _id }) => cards.get(String(_id)) ?? []), tracked, doubled };
}

/** Every framework's own repo that ingest has found, by framework id. */
export async function getFrameworks(): Promise<Record<string, CardData>> {
  await connectDb();
  const items = (await Item.find({ source: "github", sourceId: { $in: FRAMEWORK_REPOS }, status: "active" }).select(CARD_FIELDS).lean()) as StoredItem[];
  return Object.fromEntries(items.map((item) => [frameworkOf(item.sourceId)!.id, toCard(item)]));
}

/** Well-known frameworks with that name, then what a search would find. */
export async function suggestItems(q: string, { type, limit = 8 }: { type?: ItemType; limit?: number } = {}): Promise<Suggestion[]> {
  const frameworks = type && type !== "repo" ? [] : frameworksStarting(q).map(({ repo }) => repo);
  const [known, others] = await Promise.all([
    frameworks.length ? findCards({ source: "github", sourceId: { $in: frameworks } }, limit) : [],
    listItems({ q, type }, undefined, limit),
  ]);
  const unique = new Map([...known, ...others.items].map((card) => [card.id, card]));
  return [...unique.values()].slice(0, limit).map(({ id, type, title, slug, metric, owners }) => ({
    id, type, title, slug, metric, owner: formatOwners(owners),
  }));
}

export interface News {
  counts: { type: ItemType; count: number }[];
  /** How many are in the topics the visitor follows. */
  inTopics: number;
  /** The first of the list that `/trending?since=` shows. */
  top: CardData[];
  /** The saved item that grew most this week, if any did. */
  saved?: CardData;
}

/** What a returning visitor missed. The counts match `/trending?since=`. */
export async function getNews(since: string, savedIds: string[], topics?: string): Promise<News> {
  await connectDb();
  const found = (filter: QueryFilter<ItemData>) => Item.countDocuments({ $and: [{ status: "active" }, foundSince(since), NOTICED, filter] });
  const [counts, { items }, saved, followed] = await Promise.all([
    Promise.all(ITEM_TYPES.map(async (type) => ({ type, count: await found({ type }) }))),
    listItems({ since }, undefined, 3),
    savedIds.length ? getCards(savedIds) : [],
    topics ? found(inTopics(topics)) : 0,
  ]);
  const [best] = saved.filter((card) => card.delta7d > 0).sort((a, b) => b.delta7d - a.delta7d);
  return { counts, inTopics: followed, top: items, saved: best };
}

export async function getHome() {
  const now = new Date();
  const [top, tags, newest] = await Promise.all([
    Promise.all(ITEM_TYPES.map(async (type) => ({ type, items: await findCards({ type }, 6) }))),
    getTagCounts(),
    Promise.all(ITEM_TYPES.map((type) => findCards({ type, publishedAt: { $lte: now }, ...NOTICED }, 5, BY_DATE))),
  ]);
  const justLanded = newest.flat().sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const shown = top.flatMap((group) => group.items.map((item) => new Types.ObjectId(item.id)));
  const fresh = await Promise.all(
    ITEM_TYPES.map((type) => findCards({ type, _id: { $nin: shown }, publishedAt: { $gte: windowStart("7d", now) } }, 3)),
  );
  // One of each type in turn: model, paper, repo, model...
  const newThisWeek = [0, 1, 2].flatMap((row) => fresh.flatMap((list) => list[row] ?? []));
  return { top, newThisWeek, tags, justLanded };
}

/** Tags in use, in the fixed order, with how many items each has. */
export async function getTagCounts(): Promise<{ tag: AiTag; count: number }[]> {
  await connectDb();
  const rows = await Item.aggregate<{ _id: AiTag; count: number }>([
    { $match: { status: "active" } },
    { $unwind: "$aiTags" },
    { $group: { _id: "$aiTags", count: { $sum: 1 } } },
  ]);
  const counts = new Map(rows.map((row) => [row._id, row.count]));
  return AI_TAGS.flatMap((tag) => (counts.has(tag) ? [{ tag, count: counts.get(tag)! }] : []));
}

/** How many items of each type are being tracked. */
export async function getTypeCounts(): Promise<{ type: ItemType; count: number }[]> {
  await connectDb();
  return Promise.all(ITEM_TYPES.map(async (type) => ({ type, count: await Item.countDocuments({ type, status: "active" }) })));
}

export async function getLicenses(): Promise<string[]> {
  await connectDb();
  const rows = await Item.aggregate<{ _id: string }>([
    { $match: { status: "active", license: { $type: "string", $ne: "other" } } },
    { $group: { _id: "$license", count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
    { $limit: 12 },
  ]);
  return rows.map((row) => row._id);
}

export async function getItem(type: ItemType, slug: string): Promise<StoredItem | null> {
  await connectDb();
  return (await Item.findOne({ slug, type, status: { $ne: "hidden" } }).lean()) as StoredItem | null;
}

/** Renamed before the new address was stored with the old page. */
const MOVED: Record<string, string> = {
  "danielwh2-native-kit-repo": "danielwh2-dormer-repo",
  "paipiange2-ai-minigame-publisher-repo": "paipiange2-easygame-repo",
};

/** Where the page of a renamed project went, if that page can be seen. */
export async function getNewSlug(type: ItemType, slug: string): Promise<string | undefined> {
  await connectDb();
  const movedTo = MOVED[slug] ?? (await Item.findOne({ slug, type, status: "hidden", movedTo: { $exists: true } }).select("movedTo").lean())?.movedTo;
  return movedTo && (await Item.exists({ slug: movedTo, type, status: { $ne: "hidden" } })) ? movedTo : undefined;
}

/** Cards for a saved list, in its order. Items that have been hidden since are left out. */
export async function getCards(ids: string[]): Promise<CardData[]> {
  await connectDb();
  const found = (await Item.find({ _id: { $in: ids }, status: { $ne: "hidden" } }).select(CARD_FIELDS).lean()) as StoredItem[];
  const cards = new Map(found.map((item) => [String(item._id), toCard(item)]));
  return ids.flatMap((id) => cards.get(id) ?? []);
}

export interface ComparedItem {
  id: string;
  slug: string;
  title: string;
  sourceId: string;
  owners: string[];
  text: string;
  level?: Level;
  license?: string;
  params?: number;
  /** Programming language, for repos. */
  language?: string;
  stars: number;
  likes: number;
  downloads: number;
  delta7d: number;
  /** ISO dates. */
  publishedAt: string;
  firstSeenAt: string;
}

/** Models or repos for a comparison, in the order asked. Unknown and hidden ones are left out. */
export async function getCompared(slugs: string[], type: ComparedType = "model"): Promise<ComparedItem[]> {
  if (!slugs.length) return [];
  await connectDb();
  const found = (await Item.find({ type, slug: { $in: slugs }, status: { $ne: "hidden" } })
    .select("title slug sourceId orgOrAuthors description license params stack metrics trend.delta7d ai.summary ai.level publishedAt firstSeenAt").lean()) as StoredItem[];
  const items = new Map(found.map((item): [string, ComparedItem] => [item.slug, {
    id: String(item._id),
    sourceId: item.sourceId,
    slug: item.slug,
    title: item.title,
    owners: item.orgOrAuthors,
    text: item.ai?.summary ?? item.description,
    level: item.ai?.level,
    license: item.license ?? undefined,
    params: item.params ?? undefined,
    language: item.stack ?? undefined,
    stars: item.metrics?.stars ?? 0,
    likes: item.metrics?.likes ?? 0,
    downloads: item.metrics?.downloads ?? 0,
    delta7d: item.trend?.delta7d ?? 0,
    publishedAt: item.publishedAt.toISOString(),
    firstSeenAt: item.firstSeenAt.toISOString(),
  }]));
  return slugs.flatMap((slug) => items.get(slug) ?? []);
}

export type BestCard = CardData & { license?: string; params?: number };
export interface BestPage {
  items: BestCard[];
  /** How many matched in total. */
  total: number;
}

/** The most liked or starred items that belong in a "best for" list. Copies of the same model count once. */
export async function getBest(id: string): Promise<BestPage> {
  const list = findBest(id);
  if (!list) return { items: [], total: 0 };
  const { tags, fits, words, also } = list.match;
  const metric = `metrics.${MAIN_METRIC[list.type]}`;
  const computer = findComputer(fits);
  const conditions: QueryFilter<ItemData>[] = [{ type: list.type, status: "active", [metric]: { $gte: BEST_FLOOR[list.type] } }];
  if (tags) conditions.push({ aiTags: { $all: tags } });
  if (computer) conditions.push({ params: { $gt: 0, $lte: largestModel(computer) } });
  if (words) conditions.push({ $or: [{ title: words }, { "ai.summary": words }, { description: words }, { sourceId: { $in: also ?? [] } }] });
  await connectDb();
  const filter = { $and: conditions };
  const [found, total] = await Promise.all([
    Item.find(filter).sort({ [metric]: -1, _id: -1 }).limit(BEST_SHOWN * 4).select(`${CARD_FIELDS} license params`).lean(),
    Item.countDocuments(filter),
  ]);
  return { items: withoutCopies(found as StoredItem[]).slice(0, BEST_SHOWN).map((item) => ({ ...toCard(item), license: item.license ?? undefined, params: item.params ?? undefined })), total };
}

/** How many tracked repos name each well-known framework, by framework id. */
export async function getMentions(): Promise<Record<string, number>> {
  await connectDb();
  const rows = await Item.aggregate<{ _id: string; count: number }>([
    { $match: { type: "repo", status: "active", frameworks: { $exists: true }, sourceId: { $nin: FRAMEWORK_REPOS } } },
    { $unwind: "$frameworks" },
    { $group: { _id: "$frameworks", count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(rows.map(({ _id, count }) => [_id, count]));
}

/** Popular repos to compare one with: in its own field first, then any. */
export async function getComparable(slug: string, limit = 4): Promise<Suggestion[]> {
  await connectDb();
  const item = await Item.findOne({ type: "repo", slug }).select("aiTags").lean();
  if (!item) return [];
  const lists = await Promise.all([{ tag: item.aiTags[0] }, {}].map((filters) => listItems({ type: "repo", ...filters }, undefined, limit + 1)));
  const others = new Map(lists.flatMap(({ items }) => items).filter((other) => other.slug !== slug).map((other) => [other.slug, other]));
  return [...others.values()].slice(0, limit).map(({ id, type, title, slug, metric, owners }) => ({ id, type, title, slug, metric, owner: formatOwners(owners) }));
}

/** An item's place among trending items of its type, in the order of the lists, with its growth. */
export async function getBadge(slug: string): Promise<BadgeData | null> {
  await connectDb();
  const item = (await Item.findOne({ slug, status: { $ne: "hidden" } }).select(`${CARD_FIELDS} status`).lean()) as StoredItem | null;
  if (!item) return null;
  const { type, metric, delta7d } = toCard(item);
  if (item.status !== "active") return { type, metric, delta7d };
  const score = item.trend?.score ?? 0;
  const ahead = await Item.countDocuments({
    type, status: "active", $or: [{ "trend.score": { $gt: score } }, { "trend.score": score, _id: { $gt: item._id } }],
  });
  return { type, metric, delta7d, rank: ahead + 1 };
}

const SITEMAP_LIMIT = 50_000;

/** The page of the model that another one was made from. */
export async function getModelSlug(sourceId: string): Promise<string | undefined> {
  await connectDb();
  return (await Item.findOne({ type: "model", source: "huggingface", sourceId, status: { $ne: "hidden" } }).select("slug").lean())?.slug;
}

/** Items search engines may index: visible, not deleted at their source, with their own summary. Matches isIndexable(). */
export async function getIndexableItems(): Promise<Pick<StoredItem, "type" | "slug" | "ai">[]> {
  await connectDb();
  return Item.find({ status: { $ne: "hidden" }, goneAt: { $exists: false }, "ai.summary": { $exists: true } })
    .sort({ "ai.generatedAt": -1 }).limit(SITEMAP_LIMIT).select("type slug ai.generatedAt").lean() as Promise<StoredItem[]>;
}

/** The linked paper, models and repos, then popular items that share a tag. */
export async function getRelated(item: StoredItem): Promise<{ linked: CardData[]; similar: CardData[] }> {
  const links = [item.links?.paperId, ...(item.links?.modelIds ?? []), ...(item.links?.repoIds ?? [])].filter((id) => id != null);
  await connectDb();
  const [linked, similar] = await Promise.all([
    links.length
      ? Item.find({ _id: { $in: links }, status: { $ne: "hidden" } }).sort(BY_TREND).limit(9).select(CARD_FIELDS).lean()
      : [],
    item.aiTags.length ? findCards({ aiTags: { $in: item.aiTags }, _id: { $nin: [item._id, ...links] } }, 6) : [],
  ]);
  const cards = (linked as StoredItem[]).map(toCard);
  return { linked: [...cards.filter((c) => c.type === "paper"), ...cards.filter((c) => c.type !== "paper")], similar };
}

export interface HistoryPoint {
  date: string;
  value: number;
}

/** The main metric at the end of every day we have, oldest first. The last 30 days come from the snapshots, so they are never behind. */
export async function getHistory({ id, type }: Pick<CardData, "id" | "type">, now = new Date()): Promise<HistoryPoint[]> {
  const item = { _id: new Types.ObjectId(id), type };
  await connectDb();
  const [months, recent] = await Promise.all([
    DailyHistory.find({ itemId: item._id }).select("month days -_id").lean(),
    recentDays(item, now),
  ]);
  const days = new Map(months.flatMap(({ month, days }) =>
    Object.entries(days).map(([day, value]): [string, number] => [`${month}-${day}T00:00:00.000Z`, value])));
  for (const { _id, value } of recent) days.set(_id.toISOString(), value);
  return [...days].map(([date, value]) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date));
}

function recentDays(item: Pick<StoredItem, "_id" | "type">, now: Date) {
  return MetricSnapshot.aggregate<{ _id: Date; value: number }>([
    { $match: { itemId: item._id, at: { $gte: new Date(now.getTime() - 30 * DAY_MS), $lte: now } } },
    {
      $group: {
        _id: { $dateTrunc: { date: "$at", unit: "day" } },
        value: { $bottom: { sortBy: { at: 1 }, output: `$${MAIN_METRIC[item.type]}` } },
      },
    },
  ]);
}

export type DigestEntry = CardData & { growth: number };
export interface DigestPage {
  entries: DigestEntry[];
  current: boolean;
  older?: string;
  newer?: string;
}

/** Every week that has a digest, newest first. */
export async function getDigestWeeks(): Promise<{ week: string; updatedAt: Date }[]> {
  await connectDb();
  return Digest.find().sort({ week: -1 }).select("week updatedAt -_id").lean();
}

/** A week's list in its saved order, without items hidden since. */
export async function getDigest(week: string, now = new Date()): Promise<DigestPage | null> {
  await connectDb();
  const digest = await Digest.findOne({ week }).lean();
  if (!digest) return null;
  const [found, older, newer] = await Promise.all([
    Item.find({ _id: { $in: digest.entries.map((entry) => entry.itemId) }, status: { $ne: "hidden" } }).select(CARD_FIELDS).lean(),
    Digest.findOne({ week: { $lt: week } }).sort({ week: -1 }).select("week").lean(),
    Digest.findOne({ week: { $gt: week } }).sort({ week: 1 }).select("week").lean(),
  ]);
  const cards = new Map((found as StoredItem[]).map((item) => [String(item._id), toCard(item)]));
  const entries = digest.entries.flatMap(({ itemId, growth }) => {
    const card = cards.get(String(itemId));
    return card ? [{ ...card, growth }] : [];
  });
  return { entries, current: week === weekOf(now), older: older?.week, newer: newer?.week };
}

/** Every model with a price, with the pages we have for the ones that can be downloaded. */
const pastPrices = (prices: { at: Date; input: number; output: number }[]): PastPrice[] => prices.map(({ at, input, output }) => ({ at: at.toISOString(), input, output }));

export async function getPrices(): Promise<PriceList> {
  await connectDb();
  const [found, histories] = await Promise.all([ModelPrice.find().lean(), PriceHistory.find().lean()]);
  const pages = await Item.find({ type: "model", status: { $ne: "hidden" }, sourceId: { $in: found.flatMap(({ huggingfaceId }) => huggingfaceId ?? []) } }).select("sourceId slug").lean();
  const slugs = new Map(pages.map(({ sourceId, slug }) => [sourceId, slug]));
  const newest = (dates: (Date | null | undefined)[]) => dates.reduce<Date | undefined>((last, date) => (date && (!last || date > last) ? date : last), undefined)?.toISOString();
  const rows = found.map(({ key, name, maker, input, output, context, releasedAt, score, codingScore, votes, huggingfaceId }) => ({
      key, name, maker, input, output, context, releasedAt: releasedAt.toISOString(),
    score: score ?? undefined, codingScore: codingScore ?? undefined, votes: votes ?? undefined,
    open: Boolean(huggingfaceId), slug: huggingfaceId ? slugs.get(huggingfaceId) : undefined,
  }));
  const updatedAt = newest(found.map(({ updatedAt }) => updatedAt));
  const past = new Map(histories.map(({ key, prices }) => [key, pastPrices(prices)]));
  return {
    rows, updatedAt,
    changes: updatedAt ? priceChanges(rows, past, updatedAt) : [],
    since: [...past.values()].flatMap(([first]) => first?.at ?? []).sort()[0],
    scoredAt: newest(found.map(({ scoredAt }) => scoredAt)),
  };
}

export type ModelCost = Pick<PriceRow, "key" | "input" | "output" | "score"> & {
  /** For a chart. Empty when the price never changed. */
  points: PricePoint[];
};

/** Price and score of models by their Hugging Face id. The cheapest offer counts when there are several. */
export async function getCosts(sourceIds: string[]): Promise<Record<string, ModelCost>> {
  if (!sourceIds.length) return {};
  await connectDb();
  const found = await ModelPrice.find({ huggingfaceId: { $in: sourceIds } }).sort({ output: -1 }).lean();
  const histories = new Map((await PriceHistory.find({ key: { $in: found.map(({ key }) => key) } }).lean()).map(({ key, prices }) => [key, pastPrices(prices)]));
  return Object.fromEntries(found.map(({ key, huggingfaceId, input, output, score, updatedAt }) => [
    huggingfaceId!, { key, input, output, score: score ?? undefined, points: pricePoints(histories.get(key) ?? [], updatedAt.toISOString()) },
  ]));
}

export async function getMonths(): Promise<{ month: string; updatedAt: Date }[]> {
  await connectDb();
  return MonthlyReport.find().sort({ month: -1 }).select("month updatedAt -_id").lean();
}

export interface MonthlyPage {
  entries: DigestEntry[];
  found: { type: ItemType; count: number }[];
  topics: { tag: AiTag; count: number }[];
  languages: { name: string; count: number }[];
  since: Date;
  current: boolean;
  older?: string;
  newer?: string;
}

/** A month's report in its saved order, without items hidden since. */
export async function getMonthly(month: string, now = new Date()): Promise<MonthlyPage | null> {
  await connectDb();
  const report = await MonthlyReport.findOne({ month }).lean();
  if (!report) return null;
  const [cards, older, newer] = await Promise.all([
    getCards(report.entries.map(({ itemId }) => String(itemId))),
    MonthlyReport.findOne({ month: { $lt: month } }).sort({ month: -1 }).select("month").lean(),
    MonthlyReport.findOne({ month: { $gt: month } }).sort({ month: 1 }).select("month").lean(),
  ]);
  const growth = new Map(report.entries.map((entry) => [String(entry.itemId), entry.growth]));
  return {
    entries: cards.map((card) => ({ ...card, growth: growth.get(card.id)! })),
    found: report.found, topics: report.topics, languages: report.languages,
    since: report.since, current: month === monthOf(now), older: older?.month, newer: newer?.month,
  };
}

/** Items whose text shares words with a question, best match first. Only ones we can describe. */
export async function findByWords(words: string[], limit: number): Promise<CardData[]> {
  if (!words.length) return [];
  await connectDb();
  const found = await Item.find(
    { $text: { $search: words.map((word) => word.replace(/["\\-]/g, " ")).join(" ") }, status: "active", "ai.summary": { $exists: true } },
    { textScore: { $meta: "textScore" } },
  ).sort({ textScore: { $meta: "textScore" } }).limit(limit).select(CARD_FIELDS).lean();
  return (found as unknown as StoredItem[]).map(toCard);
}
