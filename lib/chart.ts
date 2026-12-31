/** 0.30000000000000004 is 0.3. */
const tidy = (value: number) => Number(value.toPrecision(12));

/** Round axis steps (1, 2, 5, 10, 20...) that enclose the data. Whole numbers only, unless a smaller step is allowed. */
export function axis(values: number[], wanted = 3, smallest = 1): { min: number; max: number; ticks: number[] } {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const rough = Math.max(smallest, (high - low) / wanted);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((n) => tidy(n * power)).find((n) => n >= rough) ?? 10 * power;
  const min = tidy(Math.floor(low / step) * step);
  const max = tidy(Math.max(Math.ceil(high / step) * step, min + step));
  const ticks = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => tidy(min + i * step));
  return { min, max, ticks };
}

export const RECENT_DAYS = 30;

interface Point { date: string; value: number }
export interface Lines {
  dates: string[];
  /** One row per line, one value per date. */
  total: number[][];
  /** The same, counted from the first date, so big and small can share one axis. */
  gained: number[][];
}

/**
 * Puts several histories on the same days, from the first day that all of them have, or null when that makes no line.
 * A day missing from one history keeps its last known value. With `days`, only that many last days.
 */
export function alignLines(histories: Point[][], days?: number): Lines | null {
  if (!histories.length || histories.some((points) => !points.length)) return null;
  const all = [...new Set(histories.flatMap((points) => points.map(({ date }) => date)))].sort();
  const limit = days === undefined ? "" : new Date(Date.parse(all.at(-1)!) - days * 86_400_000).toISOString();
  const from = [limit, ...histories.map((points) => points[0]!.date)].sort().at(-1)!;
  const dates = all.filter((date) => date >= from);
  if (dates.length < 2) return null;
  const total = histories.map((points) => {
    let next = 0;
    return dates.map((date) => {
      while (next + 1 < points.length && points[next + 1]!.date <= date) next++;
      return points[next]!.value;
    });
  });
  return { dates, total, gained: total.map((row) => row.map((value) => value - row[0]!)) };
}

/** Moves labels apart so they are at least `gap` from each other and stay between 0 and 100, in their own order. */
export function spread(places: number[], gap: number): number[] {
  const order = places.map((place, index) => ({ place, index })).sort((a, b) => a.place - b.place);
  order.forEach((label, i) => { if (i) label.place = Math.max(label.place, order[i - 1]!.place + gap); });
  let limit = 100;
  for (const label of order.toReversed()) {
    label.place = Math.min(label.place, limit);
    limit = label.place - gap;
  }
  return order.sort((a, b) => a.index - b.index).map(({ place }) => place);
}
