"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { ANSWER_SCHEMA, asksPrice, askPrompt, cleanQuestion, guidesFor, keywords, readAnswer, SYSTEM, topicsIn, VISITOR_LIMIT, type AskSource } from "@/lib/ask";
import { cachedPrices } from "@/lib/cached";
import { connectDb } from "@/lib/db";
import { formatCompact, itemPath, metricWord, TYPE_INFO } from "@/lib/display";
import { env } from "@/lib/env";
import { getLlm } from "@/lib/llm";
import { AskAnswer, AskCount } from "@/lib/models";
import { answersCost, filterPrices, formatUsd } from "@/lib/prices";
import { findByWords, listItems, type CardData } from "@/lib/queries";

export interface AskResult {
  question: string;
  answer?: string;
  sources: { title: string; path: string }[];
  /** Why there is no written answer. */
  problem?: string;
}

/** For one model, and for all of them together: the third still gets a turn when two hang. */
const MODEL_WAIT_MS = 8_000;
const MAX_WAIT_MS = 25_000;
const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const today = () => new Date().toISOString().slice(0, 10);

const toSource = (item: CardData): AskSource => ({
  title: item.title, path: itemPath(item),
  text: `${TYPE_INFO[item.type].label}, ${formatCompact(item.metric)} ${metricWord(item.type, item.metric)}. ${item.text}`,
});

async function priceSource(): Promise<AskSource[]> {
  const { rows } = await cachedPrices();
  const scored = rows.filter((row) => row.score !== undefined);
  if (!scored.length) return [];
  const line = (sort: "price" | "score") => filterPrices(scored, { sort }).slice(0, 5)
    .map((row) => `${row.name} by ${row.maker} (score ${row.score}, ${formatUsd(answersCost(row))} for 1,000 answers)`).join("; ");
  return [{ title: "Model prices and scores", path: "/prices", text: `Highest scores: ${line("score")}. Cheapest with a score: ${line("price")}.` }];
}

async function findSources(question: string): Promise<AskSource[]> {
  const [topic] = topicsIn(question);
  const [prices, matches, popular] = await Promise.all([
    asksPrice(question) ? priceSource() : [],
    findByWords(keywords(question), 5),
    topic ? listItems({ tag: topic }, undefined, 3).then(({ items }) => items) : [],
  ]);
  const all = [...guidesFor(question), ...prices, ...[...matches, ...popular].map(toSource)];
  return [...new Map(all.map((source) => [source.path, source])).values()].slice(0, 9);
}

/** Counts one more, and says whether that is still within the limit. */
async function within(key: string, limit: number): Promise<boolean> {
  if (limit <= 0) return false;
  const { count } = (await AskCount.findOneAndUpdate({ key }, { $inc: { count: 1 }, $setOnInsert: { at: new Date() } }, { upsert: true, returnDocument: "after" }).lean())!;
  return count <= limit;
}

/** Only a hash that changes every day, so nobody can be recognised from it later. */
async function visitorKey(): Promise<string> {
  const list = await headers();
  const address = list.get("x-real-ip") ?? list.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return hash(`${today()}|${address}|${process.env.REVALIDATE_SECRET ?? process.env.MONGODB_URI}`);
}

/** Called from the browser, so the input is checked here. Always gives the pages that fit, also when the AI can't answer. */
export async function askQuestion(_previous: AskResult | null, form: FormData): Promise<AskResult> {
  const question = cleanQuestion(form.get("example") ?? form.get("question"));
  if (question.length < 3) return { question, sources: [], problem: "Type a question first." };
  try {
    await connectDb();
    const key = hash(`${today()}|${question.toLowerCase()}`);
    const known = await AskAnswer.findOne({ key }).lean();
    if (known) return { question, answer: known.answer, sources: known.sources.map(({ title, path }) => ({ title: title!, path: path! })) };

    const found = await findSources(question);
    const sources = found.map(({ title, path }) => ({ title, path }));
    if (!found.length) return { question, sources, problem: "Nothing on ModelPulse matches that yet. Try other words, or name a model, a tool or a topic." };
    const llm = getLlm({ quick: true });
    const limit = env().ASK_DAILY_LIMIT;
    if (!llm || !limit) return { question, sources, problem: "Written answers are switched off at the moment. These pages fit your question best." };
    if (!(await within(await visitorKey(), VISITOR_LIMIT))) return { question, sources, problem: `You have had your ${VISITOR_LIMIT} written answers for today. These pages fit your question best.` };
    if (!(await within(hash(`${today()}|everyone`), limit))) return { question, sources, problem: "Today's written answers are used up. These pages fit your question best." };

    try {
      const late = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("took too long")), MAX_WAIT_MS).unref());
      const reply = await Promise.race([llm.complete({ system: SYSTEM, prompt: askPrompt(question, found), schema: ANSWER_SCHEMA, timeoutMs: MODEL_WAIT_MS }), late]);
      const answer = readAnswer(reply.json, found.length);
      await AskAnswer.updateOne({ key }, { $set: { answer, sources, at: new Date() } }, { upsert: true });
      return { question, answer, sources };
    } catch (error) {
      console.warn(`ask: ${(error as Error).message.slice(0, 200)}`);
      return { question, sources, problem: "The AI is busy and could not write an answer. These pages fit your question best." };
    }
  } catch (error) {
    console.error(`ask: ${(error as Error).message.slice(0, 200)}`);
    return { question, sources: [], problem: "Something went wrong. Please try again in a minute." };
  }
}
