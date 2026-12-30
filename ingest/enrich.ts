import type { Types } from "mongoose";
import { DAY_MS, ITEM_TYPES, type ItemType } from "../lib/constants";
import { FRAMEWORK_REPOS } from "../lib/frameworks";
import { HttpError, sleep, withRetry } from "../lib/http";
import { QuotaError, ReplyError, type LlmProvider } from "../lib/llm";
import { Item } from "../lib/models";
import { sourceText } from "./source-text";
import { contentHash, summarize } from "./summary";

/** How long to leave an item alone after checking it for changes or failing to summarise it. */
const RECHECK_MS = 7 * DAY_MS;
/** Less than this is too thin to summarise without guessing. */
const MIN_TEXT = 200;
const MAX_FAILURES_IN_A_ROW = 3;

export interface EnrichReport {
  written: number;
  unchanged: number;
  tooThin: number;
  failed: number;
  /** Why the step ended early. Expected, such as a used-up quota. */
  stopped?: string;
  /** Something that needs fixing, such as a rejected key. */
  error?: string;
}

type Candidate = {
  _id: Types.ObjectId; type: ItemType; sourceId: string; title: string; description: string;
  abstract?: string | null; ai?: { contentHash: string } | null;
};

/**
 * Highest-scoring items due for a look, taking types in turn: scores only compare within a type.
 * Well-known frameworks get a turn of their own, because old projects rarely score high.
 */
async function candidates(now: Date, limit: number): Promise<Candidate[]> {
  const due = { $not: { $gte: new Date(now.getTime() - RECHECK_MS) } };
  const turns = [...ITEM_TYPES.map((type) => ({ type })), { type: "repo" as const, sourceId: { $in: FRAMEWORK_REPOS } }];
  const lists = await Promise.all(turns.map((turn) =>
    Item.find({ ...turn, status: "active", "ai.generatedAt": due, "ai.checkedAt": due, aiSkippedAt: due })
      .sort({ "trend.score": -1, _id: -1 })
      .limit(limit)
      .select("type sourceId title description abstract ai.contentHash")
      .lean<Candidate[]>()));
  const inTurn = Array.from({ length: limit }, (_, rank) => lists.flatMap((list) => list[rank] ?? [])).flat();
  return [...new Map(inTurn.map((item) => [String(item._id), item])).values()];
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error)).slice(0, 300);

/** Writes AI summaries for the top items, up to `dailyLimit` a day (UTC). */
export async function enrichItems(
  llm: LlmProvider | null, dailyLimit: number, now: Date, getText: typeof sourceText = sourceText,
): Promise<EnrichReport> {
  const report: EnrichReport = { written: 0, unchanged: 0, tooThin: 0, failed: 0 };
  if (!llm) return { ...report, stopped: "no API key for the chosen provider" };

  const dayStart = new Date(Math.floor(now.getTime() / DAY_MS) * DAY_MS);
  const left = dailyLimit - (await Item.countDocuments({ "ai.generatedAt": { $gte: dayStart } }));
  if (left <= 0) return { ...report, stopped: "daily limit reached" };

  let lastRequest = 0;
  const pause = async () => {
    await sleep(Math.max(0, lastRequest + llm.minGapMs - Date.now()));
    lastRequest = Date.now();
  };
  const patient: LlmProvider = { ...llm, complete: (request) => withRetry(() => llm.complete(request), { baseMs: 4_000 }) };

  let failures = 0;
  // Twice the room, because some items turn out unchanged or too thin.
  for (const item of await candidates(now, left * 2)) {
    if (report.written >= left) break;
    const text = await getText(item).catch((error: unknown) => {
      console.warn(`source text for ${item.type} ${item.sourceId}: ${messageOf(error)}`);
      return null;
    });
    if (text === null) {
      report.failed++;
      continue;
    }
    try {
      const hash = contentHash(item.title, text);
      if (item.ai?.contentHash === hash) {
        await Item.updateOne({ _id: item._id }, { $set: { "ai.checkedAt": now } });
        report.unchanged++;
        continue;
      }
      if (text.length < MIN_TEXT) {
        await Item.updateOne({ _id: item._id }, { $set: { aiSkippedAt: now } });
        report.tooThin++;
        continue;
      }
      const { summary: { summary, whyItMatters, tags, level }, model } = await summarize(patient, item, text, pause);
      await Item.updateOne({ _id: item._id }, {
        $set: {
          ai: { summary: summary.join(" "), whyItMatters, level, model, generatedAt: now, contentHash: hash, checkedAt: now },
          aiTags: tags,
        },
        $unset: { aiSkippedAt: 1 },
      });
      report.written++;
      failures = 0;
    } catch (error) {
      if (error instanceof QuotaError) return { ...report, stopped: error.message };
      report.failed++;
      console.warn(`summary for ${item.type} ${item.sourceId}: ${messageOf(error)}`);
      if (error instanceof ReplyError) {
        await Item.updateOne({ _id: item._id }, { $set: { aiSkippedAt: now } });
        continue;
      }
      // Still refused after waiting as long as the provider asked.
      if (error instanceof HttpError && error.status === 429) return { ...report, stopped: "rate limit" };
      if (error instanceof HttpError && [400, 401, 403, 404].includes(error.status)) return { ...report, error: messageOf(error) };
      if (++failures >= MAX_FAILURES_IN_A_ROW) return { ...report, error: `Gave up after ${failures} failures: ${messageOf(error)}` };
    }
  }
  return report;
}
