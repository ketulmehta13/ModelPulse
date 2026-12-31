import type { AdapterName } from "../lib/constants";
import { IngestRun } from "../lib/models";
import { hideBlocked } from "./blocklist";
import { dedupe } from "./dedupe";
import { recordHistory } from "./history";
import { linkItems, missingPaperIds } from "./link";
import { hideLookalikes } from "./lookalikes";
import { recheckItems } from "./refresh";
import { markStale, saveItems } from "./save";
import { scoreItems, snapshotMetrics } from "./score";
import { noteSpotted } from "./spotted";
import type { Adapter, NormalizedItem } from "./types";

export interface SourceReport {
  name: AdapterName;
  itemsIn: number;
  saved: number;
  rejected: number;
  skipped: number;
  error?: string;
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error)).slice(0, 500);

function normalizeAll(adapter: Adapter, raw: unknown[]) {
  const items: NormalizedItem[] = [];
  let rejected = 0;
  let skipped = 0;
  for (const entry of raw) {
    try {
      const item = adapter.normalize(entry);
      if (item) items.push(item);
      else skipped++;
    } catch (error) {
      if (rejected++ === 0) console.warn(`${adapter.name}: first rejected item: ${messageOf(error)}`);
    }
  }
  return { items: dedupe(items), rejected, skipped };
}

async function collectFrom(adapter: Adapter) {
  const run = await IngestRun.create({ source: adapter.name, startedAt: new Date() });
  const report: SourceReport = { name: adapter.name, itemsIn: 0, saved: 0, rejected: 0, skipped: 0 };
  let items: NormalizedItem[] = [];
  try {
    const raw = await adapter.collect();
    const result = normalizeAll(adapter, raw);
    items = result.items;
    Object.assign(report, { itemsIn: raw.length, rejected: result.rejected, skipped: result.skipped });
    // Usually means the API changed shape.
    if (raw.length > 0 && result.rejected === raw.length) report.error = "Every item was rejected";
  } catch (error) {
    report.error = messageOf(error);
  }
  return { adapter, run, report, items };
}

/** Links are a bonus, so a failure here is only a warning. */
async function fetchLinked(adapter: Adapter | undefined, ids: string[]): Promise<NormalizedItem[]> {
  if (!adapter?.collectByIds || ids.length === 0) return [];
  try {
    return normalizeAll(adapter, await adapter.collectByIds(ids)).items;
  } catch (error) {
    console.warn(`${adapter.name}: could not fetch linked items: ${messageOf(error)}`);
    return [];
  }
}

/** Fetches the repos that papers name as their code, and notes the paper on each. */
async function savePaperRepos(adapters: Adapter[], items: NormalizedItem[], now: Date): Promise<number> {
  const papersByRepo = new Map<string, string[]>();
  for (const { githubRepo, sourceId } of items) {
    if (githubRepo) papersByRepo.set(githubRepo.toLowerCase(), [...(papersByRepo.get(githubRepo.toLowerCase()) ?? []), sourceId]);
  }
  const repos = await fetchLinked(adapters.find((a) => a.source === "github"), [...papersByRepo.keys()]);
  const linked = repos.map((repo) => ({
    ...repo,
    arxivIds: [...new Set([...repo.arxivIds, ...(papersByRepo.get(repo.sourceId.toLowerCase()) ?? [])])],
  }));
  return (await saveItems(linked, now)).inserted;
}

/** Fetches older papers that models and repos point to. */
async function saveCitedPapers(adapters: Adapter[], now: Date): Promise<number> {
  const adapter = adapters.find((a) => a.source === "arxiv" && a.collectByIds);
  const papers = adapter ? await fetchLinked(adapter, await missingPaperIds()) : [];
  return (await saveItems(papers, now)).inserted;
}

/** One failing source never stops the others. Check `error` on each report. */
export async function runPipeline(adapters: Adapter[], now = new Date()) {
  const results = await Promise.all(adapters.map(collectFrom));

  let totals = { inserted: 0, updated: 0, paperRepos: 0, cited: 0, rechecked: 0, renamed: 0, gone: 0, blocked: 0, lookalikes: 0, stale: 0, linked: 0, snapshots: 0, scored: 0, history: 0, spotted: 0 };
  try {
    const items = dedupe(results.flatMap((r) => r.items));
    const saved = await saveItems(items, now);
    for (const result of results) result.report.saved = result.items.length;

    const failed = new Set(results.filter((r) => r.report.error).map((r) => r.adapter.source));
    const healthy = [...new Set(adapters.map((a) => a.source))].filter((source) => !failed.has(source));
    totals = {
      ...saved,
      paperRepos: await savePaperRepos(adapters, items, now),
      cited: await saveCitedPapers(adapters, now),
      ...(await recheckItems(adapters, failed, now)),
      blocked: await hideBlocked(),
      lookalikes: healthy.includes("github") ? await hideLookalikes(now) : 0,
      stale: await markStale(healthy, now),
      linked: await linkItems(),
      snapshots: await snapshotMetrics(now),
      scored: await scoreItems(now),
      history: await recordHistory(now),
      spotted: await noteSpotted(),
    };
  } catch (error) {
    for (const { report } of results) report.error ??= `Saving failed: ${messageOf(error)}`;
  }

  await Promise.all(
    results.map(({ run, report: { itemsIn, saved, rejected, skipped, error } }) =>
      run.set({ itemsIn, saved, rejected, skipped, error, finishedAt: new Date() }).save()),
  );
  return { reports: results.map((r) => r.report), ...totals };
}
