import { IngestRun } from "./ingest-run";
import { Item } from "./item";
import { MetricSnapshot } from "./metric-snapshot";

export { IngestRun, Item, MetricSnapshot };
export type { ItemData, ItemDoc } from "./item";
export type { MetricSnapshotData } from "./metric-snapshot";
export type { IngestRunData } from "./ingest-run";

/** Automatic index building is off, so scripts that write call this first. */
export async function ensureIndexes() {
  await Promise.all([Item.createIndexes(), MetricSnapshot.createIndexes(), IngestRun.createIndexes()]);
}
