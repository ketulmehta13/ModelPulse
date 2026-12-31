import { parseArgs } from "node:util";
import { connectDb, disconnectDb } from "../lib/db";
import { AI_TAGS } from "../lib/constants";
import { env } from "../lib/env";
import { postJson } from "../lib/http";
import { getLlm } from "../lib/llm";
import { ensureIndexes } from "../lib/models";
import { tagPath } from "../lib/display";
import { siteUrl } from "../lib/site";
import { adapters } from "./adapters";
import { saveDigest } from "./digest";
import { enrichItems } from "./enrich";
import { correctTopics } from "./labels";
import { saveMonthly } from "./monthly";
import { runPipeline } from "./pipeline";
import { savePrices } from "./prices";
import { fillSizes } from "./size";
import { getNetworks, postDaily } from "./social";
import type { Adapter } from "./types";

const SUMMARIES = "summaries";
const format = (counts: object) => Object.entries(counts).map(([name, value]) => `${name}: ${value}`).join(", ");

/** Returns false if a source failed. */
async function collect(chosen: Adapter[]): Promise<boolean> {
  const { reports, ...totals } = await runPipeline(chosen);
  console.table(reports);
  console.log(format(totals));
  return !reports.some((report) => report.error);
}

/** Sizes are a bonus: without one, a page says so, and the next run tries again. */
async function addSizes() {
  try {
    console.log(`model sizes: ${format(await fillSizes())}`);
  } catch (error) {
    console.warn(`could not look up model sizes: ${(error as Error).message}`);
  }
}

/** Extras that must never fail the run. The next run tries again. */
async function extra(name: string, task: () => Promise<object | number | null>) {
  try {
    const result = await task();
    console.log(`${name}: ${result === null ? "still fresh" : typeof result === "number" ? `${result} items` : format(result) || "nothing to do"}`);
  } catch (error) {
    console.warn(`::warning::${name} did not work this time: ${(error as Error).message}`);
  }
}

/** Returns false if something needs fixing. Reaching a limit is fine. */
async function summarise(): Promise<boolean> {
  const report = await enrichItems(getLlm(), env().AI_DAILY_LIMIT, new Date());
  console.log(`summaries: ${format(report)}`);
  return !report.error;
}

/** Visits the main pages once, so the first real visitor does not wait for the new data. */
async function warmSite() {
  const paths = ["/", "/trending", "/models", "/papers", "/repos", "/weekly", "/monthly", "/prices", "/about", ...AI_TAGS.map(tagPath)];
  let ready = 0;
  for (const path of paths) {
    const response = await fetch(siteUrl(path), { signal: AbortSignal.timeout(20_000) }).catch(() => null);
    await response?.text().catch(() => null);
    if (response?.ok) ready++;
  }
  console.log(`pages prepared: ${ready} of ${paths.length}`);
}

/** Asks the site to show the new data now instead of within the hour. */
async function refreshSite() {
  const secret = env().REVALIDATE_SECRET;
  if (!secret) return;
  try {
    await postJson(siteUrl("/api/revalidate"), { authorization: `Bearer ${secret}` }, {}, 15_000);
    console.log("site refreshed");
    await warmSite();
  } catch (error) {
    console.warn(`could not refresh the site: ${(error as Error).message}. It updates by itself within an hour.`);
  }
}

async function main() {
  const { only } = parseArgs({ options: { only: { type: "string" } } }).values;
  const chosen = adapters.filter((a) => !only || a.name === only);
  if (chosen.length === 0 && only !== SUMMARIES) {
    throw new Error(`Unknown source "${only}". Choose from: ${[...adapters.map((a) => a.name), SUMMARIES].join(", ")}`);
  }

  await connectDb();
  await ensureIndexes();
  const collected = chosen.length === 0 || (await collect(chosen));
  if (chosen.some((adapter) => adapter.source === "huggingface")) await addSizes();
  const summarised = (only && only !== SUMMARIES) || (await summarise());
  await extra("corrected topics", correctTopics);
  console.log(`weekly digest: ${await saveDigest(new Date())} items`);
  await extra("monthly report", () => saveMonthly(new Date()));
  await extra("prices and scores", () => savePrices(new Date()));
  await refreshSite();
  // Last, so the links in a post lead to pages that are ready.
  await extra("social posts", async () => {
    const report = await postDaily(getNetworks(), new Date());
    for (const [network, result] of Object.entries(report)) if (result !== "posted") console.warn(`::warning::${network} ${result}`);
    return report;
  });
  // Fails the job, so a scheduled run shows up as red.
  if (!collected || !summarised) process.exitCode = 1;
}

main()
  .catch((error: Error) => {
    console.error(`Ingest failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(disconnectDb);
