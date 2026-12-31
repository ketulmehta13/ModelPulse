import type { SearchParams } from "./filters";

export interface PriceRow {
  key: string;
  name: string;
  maker: string;
  /** US dollars for a million tokens. */
  input: number;
  output: number;
  context: number;
  releasedAt: string;
  score?: number;
  codingScore?: number;
  votes?: number;
  /** Can be downloaded from Hugging Face. */
  open: boolean;
  /** Its page here, when there is one. */
  slug?: string;
}
export interface PriceList {
  rows: PriceRow[];
  updatedAt?: string;
  scoredAt?: string;
  /** Biggest first. */
  changes: PriceChange[];
  /** The first day with a recorded price. */
  since?: string;
}

/** A price from this day on, until the next one. */
export interface PastPrice { at: string; input: number; output: number }
export interface PricePoint { date: string; value: number }
export interface PriceChange extends Pick<PriceRow, "key" | "name" | "maker" | "slug"> {
  /** US dollars for 1,000 answers. */
  before: number;
  after: number;
  /** -0.25 is a quarter cheaper. */
  share: number;
  points: PricePoint[];
}

/** What the "1,000 answers" price assumes: a question of about 230 words and an answer of about 380. */
export const ANSWER = { count: 1_000, input: 300, output: 500 } as const;
export const answersCost = ({ input, output }: Pick<PriceRow, "input" | "output">) =>
  (ANSWER.count * (ANSWER.input * input + ANSWER.output * output)) / 1_000_000;

/** The price of 1,000 answers at each change and today, or nothing when it never changed. */
export function pricePoints(past: PastPrice[], today: string): PricePoint[] {
  if (past.length < 2) return [];
  const points = past.map((price) => ({ date: price.at, value: answersCost(price) }));
  const last = points.at(-1)!;
  return last.date.slice(0, 10) < today.slice(0, 10) ? [...points, { date: today, value: last.value }] : points;
}

export const CHANGE_DAYS = 30;
/** Smaller changes don't matter to anyone. */
const MIN_SHARE = 0.01;

/** Today's price next to the one 30 days ago, or next to the first one for newer models. Ups and downs in between don't count. */
export function priceChanges(rows: PriceRow[], histories: Map<string, PastPrice[]>, today: string): PriceChange[] {
  const from = new Date(Date.parse(today) - CHANGE_DAYS * 86_400_000).toISOString();
  return rows.flatMap((row) => {
    const past = histories.get(row.key) ?? [];
    const old = past.findLast(({ at }) => at <= from) ?? past[0];
    if (!old) return [];
    const [before, after] = [answersCost(old), answersCost(row)];
    const share = after / before - 1;
    if (Math.abs(share) < MIN_SHARE) return [];
    const { key, name, maker, slug } = row;
    return [{ key, name, maker, slug, before, after, share, points: pricePoints(past, today) }];
  }).sort((a, b) => Math.abs(b.share) - Math.abs(a.share) || a.name.localeCompare(b.name));
}

/** "−25%", "+50%", and "3× the price" where percent get hard to picture. */
export function percent(share: number): string {
  if (share >= 2) return `${Number((share + 1).toPrecision(2))}× the price`;
  return `${share < 0 ? "−" : "+"}${Math.min(Math.round(Math.abs(share) * 100), share < 0 ? 99 : Infinity)}%`;
}

/** "$12.50", "$0.40", and "$0.035" for small amounts, so that nothing cheap looks free. */
export function formatUsd(amount: number): string {
  if (amount >= 100) return `$${Math.round(amount).toLocaleString("en")}`;
  const digits = amount >= 0.1 || amount === 0 ? 2 : 1 - Math.floor(Math.log10(amount));
  return `$${amount.toFixed(Math.min(digits, 6))}`;
}

/** Within this many points, people prefer the better one in about 57 of 100 comparisons. */
export const CLOSE = 50;

/** The answers most visitors look for. Only models with a score take part. */
export function highlights(rows: PriceRow[]) {
  const scored = rows.filter((row): row is PriceRow & { score: number } => row.score !== undefined).sort((a, b) => b.score - a.score);
  const best = scored[0];
  if (!best) return null;
  const value = scored.filter(({ score }) => score >= best.score - CLOSE).sort((a, b) => answersCost(a) - answersCost(b))[0]!;
  return { best, value, open: scored.find((row) => row.open) };
}

export const PRICE_SORTS = [
  { id: "score", label: "Best score" },
  { id: "coding", label: "Best at coding" },
  { id: "price", label: "Cheapest" },
  { id: "new", label: "Newest" },
  { id: "context", label: "Longest input" },
] as const;
export type PriceSort = (typeof PRICE_SORTS)[number]["id"];
export interface PriceFilters { q?: string; open?: boolean; sort: PriceSort; all?: boolean }

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
export function parsePriceFilters(params: SearchParams): PriceFilters {
  const sort = PRICE_SORTS.find(({ id }) => id === one(params.sort))?.id ?? "score";
  return { q: one(params.q)?.trim().slice(0, 60) || undefined, open: one(params.open) === "1" || undefined, all: one(params.all) === "1" || undefined, sort };
}
export function pricesPath({ q, open, sort, all }: Partial<PriceFilters>): string {
  const params = new URLSearchParams({ ...(q && { q }), ...(open && { open: "1" }), ...(sort && sort !== "score" && { sort }), ...(all && { all: "1" }) });
  return `/prices${params.size ? `?${params}` : ""}`;
}

export function filterPrices(rows: PriceRow[], { q, open, sort }: PriceFilters): PriceRow[] {
  const words = (q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const value: Record<PriceSort, (row: PriceRow) => number> = {
    score: (row) => row.score ?? 0,
    coding: (row) => row.codingScore ?? 0,
    price: (row) => -answersCost(row),
    new: (row) => Date.parse(row.releasedAt),
    context: (row) => row.context,
  };
  return rows
    .filter((row) => (!open || row.open) && words.every((word) => `${row.name} ${row.maker}`.toLowerCase().includes(word)))
    .sort((a, b) => value[sort](b) - value[sort](a) || a.name.localeCompare(b.name));
}
