import { z } from "zod";
import { getJson, huggingfaceHeaders } from "../lib/http";
import { ModelPrice, PriceHistory } from "../lib/models";

// Docs: https://openrouter.ai/docs/api-reference/list-available-models (no key needed)
const PRICES = "https://openrouter.ai/api/v1/models";
// Arena's own dataset, licensed CC BY 4.0: https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset
const SCORES = "https://datasets-server.huggingface.co/filter?dataset=lmarena-ai%2Fleaderboard-dataset&config=text_style_control&split=latest";
const PAGE = 100;
const MAX_PAGES = 15;
/** A little under a day, so late runs don't skip one. */
const EVERY_MS = 20 * 3_600_000;
/** Fewer than this means something is wrong with the answer, so the old list stays. */
const MIN_MODELS = 50;
const MILLION = 1_000_000;

const priceSchema = z.object({
  id: z.string(),
  name: z.string(),
  created: z.number(),
  context_length: z.number().nullable(),
  hugging_face_id: z.string().nullish(),
  expiration_date: z.string().nullish(),
  architecture: z.object({ output_modalities: z.array(z.string()) }),
  pricing: z.object({ prompt: z.coerce.number(), completion: z.coerce.number() }),
});
const scoreSchema = z.object({
  num_rows_total: z.number(),
  rows: z.array(z.object({ row: z.object({
    model_name: z.string(), rating: z.number(), vote_count: z.number().nullable(), leaderboard_publish_date: z.string(),
  }) })),
});

export interface Price {
  key: string; name: string; maker: string; huggingfaceId?: string; input: number; output: number; context: number; releasedAt: Date;
}
export interface Score { name: string; rating: number; votes: number; date: string }

/** Text models with a normal price. Leaves out free, batch and other variants, automatic choosers and names that move to the newest version. */
export function readPrices(raw: unknown, now: Date): Price[] {
  const { data } = z.object({ data: z.array(z.unknown()) }).parse(raw);
  return data.flatMap((entry) => {
    const parsed = priceSchema.safeParse(entry);
    if (!parsed.success) return [];
    const { id, name, created, context_length, hugging_face_id, expiration_date, architecture, pricing } = parsed.data;
    if (/^~|:/.test(id) || id.startsWith("openrouter/") || !architecture.output_modalities.includes("text")) return [];
    if (!(pricing.prompt > 0) || !(pricing.completion >= 0) || !context_length) return [];
    if (expiration_date && Date.parse(expiration_date) < now.getTime()) return [];
    const [maker, ...rest] = name.split(": ");
    const perMillion = (price: number) => Number((price * MILLION).toPrecision(6));
    return [{
      key: id, name: rest.join(": ") || name, maker: rest.length ? maker! : id.split("/")[0]!, huggingfaceId: hugging_face_id || undefined,
      input: perMillion(pricing.prompt), output: perMillion(pricing.completion), context: context_length, releasedAt: new Date(created * 1_000),
    }];
  });
}

const plain = (text: string) => text.toLowerCase().replace(/[^a-z\d]/g, "");

/** "Claude Opus 4.5 (High, 20251101)" is "claudeopus45" from 20251101. Settings such as "High" don't make it another model. */
export function nameParts(name: string): { base: string; date: string } {
  const date = [...name.matchAll(/\(([^)]*)\)/g)].flatMap(([, inside]) => inside!.split(","))
    .map((part) => part.trim().replaceAll("-", "")).find((part) => /^\d{4,8}$/.test(part)) ?? "";
  return { base: plain(name.replace(/\([^)]*\)/g, "")), date };
}

/** Finds a model's score by its name, or nothing when it isn't certain that both mean the same version. */
export function scoreFinder(scores: Score[]) {
  const byName = new Map<string, Map<string, Score>>();
  for (const score of scores) {
    const { base, date } = nameParts(score.name);
    const dates = byName.get(base) ?? new Map<string, Score>();
    // The same model tested with different settings: its best one counts.
    if (!(dates.get(date) && dates.get(date)!.rating >= score.rating)) dates.set(date, score);
    byName.set(base, dates);
  }
  return (name: string): Score | undefined => {
    const { base, date } = nameParts(name);
    const dates = byName.get(base);
    if (dates?.has(date)) return dates.get(date);
    // "Qwen3 Instruct 2507" is written "Qwen3-Instruct (2507)" there.
    const ending = /^(.+?)(\d{4})$/.exec(base);
    if (!dates && ending) return byName.get(ending[1]!)?.get(ending[2]!);
    // A full date is only the release day. A short one such as 0324 marks a newer version of the same name.
    const [only, ...others] = dates ?? [];
    return !date && only && !others.length && only[0].length >= 6 ? only[1] : undefined;
  };
}

async function fetchScores(category: "overall" | "coding"): Promise<Score[]> {
  const scores: Score[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const url = `${SCORES}&where=${encodeURIComponent(`"category"='${category}'`)}&offset=${page * PAGE}&length=${PAGE}`;
    const { rows, num_rows_total } = scoreSchema.parse(await getJson(url, huggingfaceHeaders()));
    scores.push(...rows.map(({ row }) => ({ name: row.model_name, rating: row.rating, votes: row.vote_count ?? 0, date: row.leaderboard_publish_date })));
    if (!rows.length || scores.length >= num_rows_total) break;
  }
  return scores;
}

/** Adds a model's first price and every later change. The list of the day before is the start for models without a history. */
async function recordPrices(prices: Price[], now: Date): Promise<number> {
  const [saved, listed] = await Promise.all([PriceHistory.find().lean(), ModelPrice.find().select("key input output updatedAt").lean()]);
  const histories = new Map(saved.map((history) => [history.key, history.prices.at(-1)]));
  const before = new Map(listed.map(({ key, input, output, updatedAt }) => [key, { at: updatedAt, input, output }]));
  let changed = 0;
  const writes = prices.flatMap(({ key, input, output }) => {
    const known = histories.get(key);
    const last = known ?? before.get(key);
    const same = last?.input === input && last.output === output;
    if (known && same) return [];
    if (last && !same) changed++;
    const added = [...(!known && last ? [last] : []), ...(same ? [] : [{ at: now, input, output }])];
    return [{ updateOne: { filter: { key }, update: { $push: { prices: { $each: added } } }, upsert: true } }];
  });
  if (writes.length) await PriceHistory.bulkWrite(writes, { ordered: false });
  return changed;
}

/** Writes the list and removes what is no longer offered. Without scores, the old ones stay. */
export async function storePrices(prices: Price[], scores: { overall: Score[]; coding: Score[] } | null, now: Date): Promise<{ prices: number; scored: number; changed: number }> {
  if (prices.length < MIN_MODELS) throw new Error(`only ${prices.length} usable models in the price list`);
  // First, because it needs yesterday's list. Doing it again after a failure adds nothing twice.
  const changed = await recordPrices(prices, now);
  const [overall, coding] = [scoreFinder(scores?.overall ?? []), scoreFinder(scores?.coding ?? [])];
  let scored = 0;
  await ModelPrice.bulkWrite(prices.map(({ key, ...price }) => {
    const found = overall(price.name);
    if (found) scored++;
    const score = found && { score: Math.round(found.rating), votes: Math.round(found.votes), scoredAt: new Date(found.date) };
    const codingScore = found && coding(price.name)?.rating;
    const unset = {
      ...(!price.huggingfaceId && { huggingfaceId: 1 as const }),
      ...(scores && !score && { score: 1 as const, votes: 1 as const, scoredAt: 1 as const }),
      ...(scores && !codingScore && { codingScore: 1 as const }),
    };
    const { huggingfaceId, ...rest } = price;
    return { updateOne: {
      filter: { key },
      update: {
        $set: { ...rest, ...(huggingfaceId && { huggingfaceId }), ...score, ...(codingScore && { codingScore: Math.round(codingScore) }), updatedAt: now },
        ...(Object.keys(unset).length && { $unset: unset }),
      },
      upsert: true,
    } };
  }), { ordered: false });
  await ModelPrice.deleteMany({ updatedAt: { $lt: now } });
  return { prices: prices.length, scored, changed };
}

/** Once a day. Returns null when the list is still fresh. */
export async function savePrices(now: Date) {
  const newest = await ModelPrice.findOne().sort({ updatedAt: -1 }).select("updatedAt").lean();
  if (newest && now.getTime() - newest.updatedAt.getTime() < EVERY_MS) return null;
  const [raw, scores] = await Promise.all([
    getJson(PRICES),
    Promise.all([fetchScores("overall"), fetchScores("coding")])
      .then(([overall, coding]) => ({ overall, coding }))
      .catch((error: Error) => void console.warn(`could not fetch test scores, keeping the old ones: ${error.message}`)),
  ]);
  return storePrices(readPrices(raw, now), scores?.overall.length ? scores : null, now);
}
