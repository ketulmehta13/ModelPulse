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
export interface PriceList { rows: PriceRow[]; updatedAt?: string; scoredAt?: string }

/** What the "1,000 answers" price assumes: a question of about 230 words and an answer of about 380. */
export const ANSWER = { count: 1_000, input: 300, output: 500 } as const;
export const answersCost = ({ input, output }: Pick<PriceRow, "input" | "output">) =>
  (ANSWER.count * (ANSWER.input * input + ANSWER.output * output)) / 1_000_000;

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
