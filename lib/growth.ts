import { DAY_MS } from "./constants";
import { formatDate, formatNumber } from "./display";

type Tracked = { publishedAt: Date | string; firstSeenAt: Date | string };

/** Whether our numbers cover all of the last `days`: we watched it that long, or it didn't exist before. */
export function isCovered({ publishedAt, firstSeenAt }: Tracked, days: number, now = Date.now()): boolean {
  const start = now - days * DAY_MS;
  return +new Date(firstSeenAt) <= start || +new Date(publishedAt) >= start;
}

const signed = (value: number) => `${value > 0 ? "+" : ""}${formatNumber(value)}`;
export const NOT_KNOWN = "Not known yet";

/** Growth as [label, value]. Something we have only just found didn't stand still: we just don't know yet, so it never says 0. */
export function dayGrowth(item: Tracked, metric: string, delta: number, now?: number): [string, string] {
  return [`${metric}, last 24 hours`, isCovered(item, 1, now) ? signed(delta) : NOT_KNOWN];
}
export function weekGrowth(item: Tracked, metric: string, delta: number, now?: number): [string, string] {
  if (isCovered(item, 7, now)) return [`${metric}, last 7 days`, signed(delta)];
  return isCovered(item, 1, now) ? [`${metric} since ${formatDate(item.firstSeenAt)}`, signed(delta)] : [`${metric}, last 7 days`, NOT_KNOWN];
}

/** The same for a table, where all columns share one label. */
export function weekCell(item: Tracked & { delta7d: number }, now?: number): string {
  if (!isCovered(item, 1, now)) return NOT_KNOWN;
  return isCovered(item, 7, now) ? signed(item.delta7d) : `${signed(item.delta7d)} since ${formatDate(item.firstSeenAt)}`;
}
/** Growth to pick the fastest by. All the same when one isn't covered, so that nobody wins an unfair race. */
export const comparableGrowth = (items: (Tracked & { delta7d: number })[], now?: number): number[] =>
  items.map(({ delta7d }) => (items.every((item) => isCovered(item, 7, now)) ? delta7d : 0));
