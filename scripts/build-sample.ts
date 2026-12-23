import { createHash } from "node:crypto";
import { Types } from "mongoose";
import { DAY_MS, type ItemType, type Source } from "../lib/constants";
import { slugFor } from "../lib/slug";
import { sampleItems, type SampleItem } from "./sample-items";

const SOURCE: Record<ItemType, Source> = { model: "huggingface", paper: "arxiv", repo: "github" };
const METRIC = { model: "downloads", paper: "upvotes", repo: "stars" } as const;
const HISTORY_DAYS = 30;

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
    summary: `${item.name} is ${what} made up for local testing. ${item.description} Real summaries replace this text once the AI step runs.`,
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

  const items = sampleItems.map((s) => {
    const sourceId = s.type === "paper" ? arxivId(s.key) : `${s.owner}/${s.name}`;
    const delta24h = valueAt(s, 0) - valueAt(s, 1);
    const delta7d = valueAt(s, 0) - valueAt(s, 7);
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
      metrics: metricsAt(s, 0),
      // Stand-in for the real scoring that arrives with metric snapshots (step 4).
      trend: { score: Number((2 * Math.log10(1 + delta24h) + Math.log10(1 + delta7d)).toFixed(3)), delta24h, delta7d },
      ai: sampleAi(s, now),
      arxivIds: s.paper ? [arxivId(s.paper)] : [],
      links: {
        paperId: s.paper ? idFor(s.paper) : undefined,
        modelIds: paperKey ? linked("model", paperKey).filter((id) => !id.equals(idFor(s.key))) : [],
        repoIds: paperKey ? linked("repo", paperKey).filter((id) => !id.equals(idFor(s.key))) : [],
      },
      publishedAt: daysAgo(s.ageDays),
      firstSeenAt: daysAgo(s.ageDays),
      lastSeenAt: now,
      status: "active" as const,
    };
  });

  const snapshots = sampleItems.flatMap((s) =>
    Array.from({ length: Math.min(s.ageDays, HISTORY_DAYS) + 1 }, (_, day) => ({
      itemId: idFor(s.key), at: daysAgo(day), ...metricsAt(s, day),
    })),
  );

  return { items, snapshots };
}
