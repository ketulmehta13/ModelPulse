import type { Metric, NormalizedItem } from "./types";

export const itemKey = (item: Pick<NormalizedItem, "source" | "sourceId">) => `${item.source}:${item.sourceId}`;

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];

/** The first item wins; the second fills gaps. Metrics keep the higher value. */
function merge(a: NormalizedItem, b: NormalizedItem): NormalizedItem {
  const metrics = { ...a.metrics };
  for (const [name, value] of Object.entries(b.metrics) as [Metric, number][]) {
    metrics[name] = Math.max(metrics[name] ?? 0, value);
  }
  return {
    ...a,
    orgOrAuthors: a.orgOrAuthors.length ? a.orgOrAuthors : b.orgOrAuthors,
    description: a.description || b.description,
    abstract: a.abstract ?? b.abstract,
    tags: union(a.tags, b.tags),
    license: a.license ?? b.license,
    pipelineTag: a.pipelineTag ?? b.pipelineTag,
    metrics,
    githubRepo: a.githubRepo ?? b.githubRepo,
    arxivIds: union(a.arxivIds, b.arxivIds),
    publishedAt: a.publishedAt < b.publishedAt ? a.publishedAt : b.publishedAt,
  };
}

/** One item per (source, sourceId). Both paper adapters use the arXiv id, so papers merge here. */
export function dedupe(items: NormalizedItem[]): NormalizedItem[] {
  const byKey = new Map<string, NormalizedItem>();
  for (const item of items) {
    const existing = byKey.get(itemKey(item));
    byKey.set(itemKey(item), existing ? merge(existing, item) : item);
  }
  return [...byKey.values()];
}
