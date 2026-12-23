import type { AdapterName } from "../lib/constants";
import { IngestRun } from "../lib/models";
import { dedupe } from "./dedupe";
import { linkItems, missingPaperIds } from "./link";
import { markStale, saveItems } from "./save";
import { scoreItems, snapshotMetrics } from "./score";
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

/** Fetches older papers that models and repos point to. Links are a bonus, so failing here is only a warning. */
async function saveCitedPapers(adapters: Adapter[], now: Date): Promise<number> {
  const adapter = adapters.find((a) => a.collectByIds);
  const ids = adapter ? await missingPaperIds() : [];
  if (!adapter?.collectByIds || ids.length === 0) return 0;
  try {
    const { items } = normalizeAll(adapter, await adapter.collectByIds(ids));
    return (await saveItems(items, now)).inserted;
  } catch (error) {
    console.warn(`Could not fetch cited papers: ${messageOf(error)}`);
    return 0;
  }
}

/** One failing source never stops the others. Check `error` on each report. */
export async function runPipeline(adapters: Adapter[], now = new Date()) {
  const results = await Promise.all(adapters.map(collectFrom));

  let totals = { inserted: 0, updated: 0, cited: 0, stale: 0, linked: 0, snapshots: 0, scored: 0 };
  try {
    const saved = await saveItems(dedupe(results.flatMap((r) => r.items)), now);
    for (const { report, items } of results) report.saved = items.length;

    const failed = new Set(results.filter((r) => r.report.error).map((r) => r.adapter.source));
    const healthy = [...new Set(adapters.map((a) => a.source))].filter((source) => !failed.has(source));
    totals = {
      ...saved,
      cited: await saveCitedPapers(adapters, now),
      stale: await markStale(healthy, now),
      linked: await linkItems(),
      snapshots: await snapshotMetrics(now),
      scored: await scoreItems(now),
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
