import type { SearchParams } from "./filters";
import { CLOSE, type PriceRow } from "./prices";

/** What people use a model for: how much text goes in and comes out (in tokens), and which score counts. */
export const JOBS = [
  { id: "chat", label: "Chat and writing", input: 300, output: 500, score: "score", text: "a question of about 230 words and an answer of about 380" },
  { id: "coding", label: "Coding", input: 3_000, output: 800, score: "codingScore", text: "about 2,300 words of code and instructions in, and about 600 words out" },
  { id: "documents", label: "Reading documents", input: 5_000, output: 400, score: "score", text: "a document of about 3,800 words in, and an answer of about 300" },
] as const;
export type Job = (typeof JOBS)[number];

/** A gap this small is hardly noticeable: people prefer the better one in about 53 of 100 comparisons. */
export const SAME = 20;
/** A score from fewer votes can still move a lot, so such a model is never suggested. */
const MIN_VOTES = 2_000;
/** Switching is work. Below a tenth it isn't worth it. */
const MIN_SAVING = 0.1;
/** US dollars a month. Nobody looks for a way to save on less. */
const MIN_BILL = 20;
const MAX_ANSWERS = 1_000_000_000;
export const DEFAULT_ANSWERS = 10_000;

export interface CostQuestion { model?: string; answers: number; job: Job }

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
export function parseCost(params: SearchParams): CostQuestion {
  const answers = Math.round(Number(one(params.n)));
  return {
    model: one(params.m)?.slice(0, 120) || undefined,
    answers: answers >= 1 ? Math.min(answers, MAX_ANSWERS) : DEFAULT_ANSWERS,
    job: JOBS.find(({ id }) => id === one(params.for)) ?? JOBS[0],
  };
}
const query = (model: string, answers: number, job: Job) => new URLSearchParams({ m: model, n: String(answers), for: job.id });
export const costPath = (model: string, answers = DEFAULT_ANSWERS, job: Job = JOBS[0]) => `/cost?${query(model, answers, job)}`;
export const costImagePath = (model: string, answers: number, job: Job) => `/cost/image?${query(model, answers, job)}`;

export const monthlyCost = ({ input, output }: Pick<PriceRow, "input" | "output">, answers: number, job: Job) =>
  (answers * (job.input * input + job.output * output)) / 1_000_000;

export interface Option { kind: "same" | "cheapest" | "maker"; row: PriceRow; score: number; cost: number; saving: number; share: number }
export interface CostResult {
  row: PriceRow;
  score: number;
  cost: number;
  /** The one to look at first comes first. Empty when the model is already a good price. */
  options: Option[];
}

const sameMaker = (a: PriceRow, b: PriceRow) => a.maker.toLowerCase() === b.maker.toLowerCase();

/** Cheaper models that people rate about as high. Nothing for a model without a score, because then nobody knows what is as good. */
export function findCheaper(rows: PriceRow[], { model, answers, job }: CostQuestion): CostResult | null {
  const row = rows.find(({ key }) => key === model);
  const score = row?.[job.score];
  if (!row || score === undefined) return null;
  const cost = monthlyCost(row, answers, job);
  const cheaper = rows.flatMap((other) => {
    const rated = other[job.score];
    const price = monthlyCost(other, answers, job);
    if (rated === undefined || rated < score - CLOSE || (other.votes ?? 0) < MIN_VOTES || price > cost * (1 - MIN_SAVING)) return [];
    return [{ row: other, score: rated, cost: price, saving: cost - price, share: 1 - price / cost }];
  }).sort((a, b) => a.cost - b.cost || b.score - a.score);
  const found: [Option["kind"], (typeof cheaper)[number] | undefined][] = [
    ["same", cheaper.find((other) => other.score >= score - SAME)],
    ["cheapest", cheaper[0]],
    ["maker", cheaper.find((other) => sameMaker(other.row, row))],
  ];
  const options: Option[] = [];
  for (const [kind, option] of found) {
    if (option && !options.some((known) => known.row.key === option.row.key)) options.push({ kind, ...option });
  }
  return { row, score, cost, options };
}

/** Models with a score, by company, for the list to choose from. Companies and models from A to Z, newer versions first. */
export function modelGroups(rows: PriceRow[]): { maker: string; rows: PriceRow[] }[] {
  const groups = new Map<string, { maker: string; rows: PriceRow[] }>();
  for (const row of rows) {
    if (row.score === undefined) continue;
    const group = groups.get(row.maker.toLowerCase());
    if (!group) groups.set(row.maker.toLowerCase(), { maker: row.maker, rows: [row] });
    else {
      group.rows.push(row);
      // "Qwen" and "qwen" are one company. The one with a capital looks better.
      if (row.maker < group.maker) group.maker = row.maker;
    }
  }
  return [...groups.values()]
    .map((group) => ({ ...group, rows: group.rows.sort((a, b) => b.releasedAt.localeCompare(a.releasedAt) || a.name.localeCompare(b.name)) }))
    .sort((a, b) => a.maker.localeCompare(b.maker));
}

/** Models with a real bill, and a much cheaper one that is about as good. The most compared ones, two of a company at most. */
export function examples(rows: PriceRow[], count = 6): { row: PriceRow; option: Option }[] {
  const makers = new Map<string, number>();
  const found: { row: PriceRow; option: Option }[] = [];
  for (const row of rows.filter(({ score }) => score !== undefined).sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0))) {
    const result = findCheaper(rows, { model: row.key, answers: DEFAULT_ANSWERS, job: JOBS[0] });
    const option = result?.options.find(({ kind, share }) => kind === "same" && share >= 0.3);
    const maker = row.maker.toLowerCase();
    const shown = makers.get(maker) ?? 0;
    if (!result || !option || result.cost < MIN_BILL || shown === 2) continue;
    makers.set(maker, shown + 1);
    found.push({ row, option });
    if (found.length === count) break;
  }
  return found;
}
