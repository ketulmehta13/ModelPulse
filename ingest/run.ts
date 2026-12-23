import { parseArgs } from "node:util";
import { connectDb, disconnectDb } from "../lib/db";
import { env } from "../lib/env";
import { getLlm } from "../lib/llm";
import { ensureIndexes } from "../lib/models";
import { adapters } from "./adapters";
import { enrichItems } from "./enrich";
import { runPipeline } from "./pipeline";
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

/** Returns false if something needs fixing. Reaching a limit is fine. */
async function summarise(): Promise<boolean> {
  const report = await enrichItems(getLlm(), env().AI_DAILY_LIMIT, new Date());
  console.log(`summaries: ${format(report)}`);
  return !report.error;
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
  const summarised = (only && only !== SUMMARIES) || (await summarise());
  // Fails the job, so a scheduled run shows up as red.
  if (!collected || !summarised) process.exitCode = 1;
}

main()
  .catch((error: Error) => {
    console.error(`Ingest failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(disconnectDb);
