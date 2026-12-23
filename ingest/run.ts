import { parseArgs } from "node:util";
import { connectDb, disconnectDb } from "../lib/db";
import { ensureIndexes } from "../lib/models";
import { adapters } from "./adapters";
import { runPipeline } from "./pipeline";

async function main() {
  const { values } = parseArgs({ options: { only: { type: "string" } } });
  const chosen = values.only ? adapters.filter((a) => a.name === values.only) : adapters;
  if (chosen.length === 0) {
    throw new Error(`Unknown source "${values.only}". Choose from: ${adapters.map((a) => a.name).join(", ")}`);
  }

  await connectDb();
  await ensureIndexes();
  const { reports, ...totals } = await runPipeline(chosen);

  console.table(reports);
  console.log(Object.entries(totals).map(([name, count]) => `${name}: ${count}`).join(", "));
  // A failed source fails the job, so a scheduled run shows up as red.
  if (reports.some((report) => report.error)) process.exitCode = 1;
}

main()
  .catch((error: Error) => {
    console.error(`Ingest failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(disconnectDb);
