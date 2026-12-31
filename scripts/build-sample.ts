import { createHash } from "node:crypto";
import { Types } from "mongoose";
import { MAIN_METRIC, rawScore, scaleByType } from "../lib/scoring";
import { DAY_MS, type ItemType, type Source } from "../lib/constants";
import { slugFor } from "../lib/slug";
import { sampleItems, type SampleItem } from "./sample-items";

const SOURCE: Record<ItemType, Source> = { model: "huggingface", paper: "arxiv", repo: "github" };
const METRIC = { model: "downloads", paper: "upvotes", repo: "stars" } as const;
const HISTORY_DAYS = 30;
/** Older than any snapshot, to show what is kept for good. */
const LONG_HISTORY_DAYS = 200;

const sha = (text: string) => createHash("sha256").update(text).digest("hex");
/** The same id on every run, so re-seeding keeps links and URLs stable. */
const idFor = (key: string) => new Types.ObjectId(sha(`sample:${key}`).slice(0, 24));

/** Main metric `daysAgo` days back: growth is spread over the item's life, up to 30 days. */
function valueAt(item: SampleItem, daysAgo: number): number {
  const span = Math.min(item.ageDays, HISTORY_DAYS);
  const elapsed = Math.max(0, 1 - daysAgo / span);
  return Math.round(item.total * (1 - item.growth + item.growth * elapsed ** 1.5));
}

function metricsAt(item: SampleItem, daysAgo: number) {
  const value = valueAt(item, daysAgo);
  return {
    likes: item.type === "model" ? Math.round(value / 90) : 0,
    downloads: 0, stars: 0, upvotes: 0,
    [METRIC[item.type]]: value,
  };
}

function sampleAi(item: SampleItem, now: Date) {
  if (item.pending) return undefined;
  const what = { model: "an AI model", paper: "a research paper", repo: "an open-source project" }[item.type];
  return {
    summary: `${item.name} is ${what} made up for local testing. ${item.description} Real summaries, with words such as "context window", replace this text once the AI step runs.`,
    whyItMatters: "It shows how a finished page looks before any real data is collected.",
    level: item.level,
    model: "sample",
    generatedAt: now,
    contentHash: sha(item.name + item.description),
  };
}

export function buildSample(now = new Date()) {
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);
  const arxivId = (key: string) => `sample-${key}`;
  const linked = (type: ItemType, paperKey: string) =>
    sampleItems.filter((s) => s.type === type && s.paper === paperKey).map((s) => idFor(s.key));

  const trends = scaleByType(sampleItems.map((s) => {
    const main = (days: number) => metricsAt(s, days)[MAIN_METRIC[s.type]];
    const delta24h = main(0) - main(1);
    const delta7d = main(0) - main(7);
    return { type: s.type, delta24h, delta7d, raw: rawScore({ delta24h, delta7d, publishedAt: daysAgo(s.ageDays), now }) };
  }));

  const codeOf = (paperKey: string) => {
    const repo = sampleItems.find((s) => s.type === "repo" && s.paper === paperKey);
    return repo && `${repo.owner}/${repo.name}`;
  };

  const items = sampleItems.map((s, index) => {
    const { score, delta24h, delta7d } = trends[index]!;
    const sourceId = s.type === "paper" ? arxivId(s.key) : `${s.owner}/${s.name}`;
    const paperKey = s.type === "paper" ? s.key : s.paper;
    return {
      _id: idFor(s.key),
      type: s.type,
      source: SOURCE[s.type],
      sourceId,
      title: s.name,
      slug: slugFor({ type: s.type, sourceId, title: s.name }),
      url: `https://example.com/${sourceId}`,
      orgOrAuthors: s.owner.split(", "),
      description: s.description,
      tags: s.tags,
      aiTags: s.pending ? [] : s.aiTags,
      license: s.license,
      pipelineTag: s.pipelineTag,
      stack: s.language?.toLowerCase(),
      frameworks: s.frameworks,
      ...(s.name === "Router-8B-Instruct" && { baseModel: "sample-kitelab/AskFirst-70B", baseKind: "finetune" }),
      params: s.billions && s.billions * 1e9,
      metrics: metricsAt(s, 0),
      trend: { score, delta24h, delta7d },
      ai: sampleAi(s, now),
      githubRepo: s.type === "paper" ? codeOf(s.key) : undefined,
      arxivIds: s.paper ? [arxivId(s.paper)] : [],
      links: {
        paperId: s.paper ? idFor(s.paper) : undefined,
        modelIds: paperKey ? linked("model", paperKey).filter((id) => !id.equals(idFor(s.key))) : [],
        repoIds: paperKey ? linked("repo", paperKey).filter((id) => !id.equals(idFor(s.key))) : [],
      },
      publishedAt: daysAgo(s.ageDays),
      firstSeenAt: daysAgo(s.ageDays),
      lastSeenAt: now,
      spotted: s.type === "repo" ? { at: daysAgo(Math.min(s.ageDays, LONG_HISTORY_DAYS)), stars: valueAt(s, s.ageDays) } : undefined,
      status: "active" as const,
    };
  });

  const snapshots = sampleItems.flatMap((s) =>
    Array.from({ length: Math.min(s.ageDays, HISTORY_DAYS) + 1 }, (_, day) => ({
      itemId: idFor(s.key), at: daysAgo(day), ...metricsAt(s, day),
    })),
  );

  const history = sampleItems.flatMap((s) => {
    const months = new Map<string, { itemId: Types.ObjectId; month: string; days: Record<string, number>; lastDay: Date }>();
    for (let day = Math.min(s.ageDays, LONG_HISTORY_DAYS); day >= 0; day--) {
      const date = daysAgo(day).toISOString();
      const month = date.slice(0, 7);
      const entry = months.get(month) ?? { itemId: idFor(s.key), month, days: {}, lastDay: now };
      entry.days[date.slice(8, 10)] = metricsAt(s, day)[MAIN_METRIC[s.type]];
      entry.lastDay = new Date(date.slice(0, 10));
      months.set(month, entry);
    }
    return [...months.values()];
  });

  const price = (owner: string, name: string, input: number, output: number, score?: number, huggingfaceId?: string) => ({
    key: `sample-${owner}/${name}`.toLowerCase(), name, maker: owner, huggingfaceId, input, output, context: 128_000, releasedAt: daysAgo(20),
    ...(score && { score, codingScore: score + 12, votes: 5_000, scoredAt: daysAgo(1) }), updatedAt: now,
  });
  const prices = [
    price("Bigco", "Closed-Max", 10, 50, 1520),
    price("Bigco", "Closed-Mini", 0.4, 1.6, 1485),
    price("Northlight", "Router-8B-Instruct", 0.05, 0.1, 1390, "sample-northlight/Router-8B-Instruct"),
    price("Kitelab", "AskFirst-70B", 0.6, 2.4, 1450, "sample-kitelab/AskFirst-70B"),
    price("Newlab", "Untested-1", 0.02, 0.06),
  ];

  /** Earlier prices as [days ago, input, output]. Today's price follows, unless it never changed. */
  const past: Record<string, [number, number, number][]> = {
    "sample-bigco/closed-max": [[50, 15, 75], [24, 12, 60], [6, 10, 50]],
    "sample-bigco/closed-mini": [[50, 0.3, 1.2], [12, 0.4, 1.6]],
    "sample-northlight/router-8b-instruct": [[20, 0.08, 0.16], [9, 0.05, 0.1]],
  };
  const priceHistory = prices.map(({ key, input, output }) => ({
    key, prices: (past[key] ?? [[20, input, output]]).map(([day, input, output]) => ({ at: daysAgo(day), input, output })),
  }));

  return { items, snapshots, history, prices, priceHistory };
}
