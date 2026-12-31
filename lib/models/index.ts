import { AskAnswer, AskCount } from "./ask";
import { DailyHistory } from "./daily-history";
import { Digest } from "./digest";
import { IngestRun } from "./ingest-run";
import { Item } from "./item";
import { MetricSnapshot } from "./metric-snapshot";
import { ModelPrice } from "./model-price";
import { MonthlyReport } from "./monthly-report";
import { PriceHistory } from "./price-history";
import { SocialPost } from "./social-post";

export { AskAnswer, AskCount, DailyHistory, Digest, IngestRun, Item, MetricSnapshot, ModelPrice, MonthlyReport, PriceHistory, SocialPost };
export type { ItemData, ItemDoc } from "./item";
export type { MetricSnapshotData } from "./metric-snapshot";
export type { IngestRunData } from "./ingest-run";

/** Automatic index building is off, so scripts that write call this first. */
export async function ensureIndexes() {
  await Promise.all([Item, MetricSnapshot, DailyHistory, IngestRun, Digest, ModelPrice, MonthlyReport, PriceHistory, SocialPost, AskCount, AskAnswer].map((model) => model.createIndexes()));
}
