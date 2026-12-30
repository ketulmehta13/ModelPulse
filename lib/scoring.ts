import { DAY_MS, type ItemType } from "./constants";

/**
 * The number that shows interest in each type. Models use likes because Hugging
 * Face's download count covers a rolling 30 days, so it can fall for a popular model.
 */
export const MAIN_METRIC = { model: "likes", paper: "upvotes", repo: "stars" } as const satisfies Record<ItemType, string>;

const RECENCY_DAYS = 14;
const RECENCY_WEIGHT = 0.5;
/** Enough to order items that grow equally, such as ones just found, and too little to outrank real growth. */
const SIZE_WEIGHT = 0.02;

/**
 * Growth inside a window. `baseline` is the oldest value we know for that window.
 * Something published inside the window started from zero, so all of it is growth.
 */
export function growth(input: { current: number; baseline?: number; publishedAt: Date; windowStart: Date }): number {
  const start = input.publishedAt >= input.windowStart ? 0 : (input.baseline ?? input.current);
  return input.current - start;
}

/** Log scale, so 10 to 100 counts as much as 100 to 1,000. The last day counts double. */
export function rawScore(input: { delta24h: number; delta7d: number; publishedAt: Date; now: Date; total?: number }): number {
  const log = (value: number) => Math.log10(1 + Math.max(0, value));
  const ageDays = Math.max(0, (input.now.getTime() - input.publishedAt.getTime()) / DAY_MS);
  const recency = RECENCY_WEIGHT * Math.max(0, 1 - ageDays / RECENCY_DAYS);
  return 2 * log(input.delta24h) + log(input.delta7d) + recency + SIZE_WEIGHT * log(input.total ?? 0);
}

/** Scales scores to 0-100 within each type, so papers can stand next to repos in mixed lists. */
export function scaleByType<T extends { type: ItemType; raw: number }>(items: T[]): (T & { score: number })[] {
  const top = new Map<ItemType, number>();
  for (const { type, raw } of items) top.set(type, Math.max(top.get(type) ?? 0, raw));
  return items.map((item) => {
    const max = top.get(item.type)!;
    return { ...item, score: max > 0 ? Math.round((item.raw / max) * 10_000) / 100 : 0 };
  });
}
