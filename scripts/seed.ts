import { connectDb, disconnectDb } from "../lib/db";
import { env } from "../lib/env";
import { ensureIndexes, Item, MetricSnapshot } from "../lib/models";
import { buildSample } from "./build-sample";

const args = new Set(process.argv.slice(2));

function isLocal(uri: string): boolean {
  const hosts = uri.replace(/^mongodb(\+srv)?:\/\//, "").split("/")[0]!.split("@").pop()!;
  return hosts.split(",").every((host) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host));
}

async function main() {
  const uri = env().MONGODB_URI;
  if (!isLocal(uri) && !args.has("--allow-remote")) {
    throw new Error("MONGODB_URI is not a local database. Add --allow-remote to put sample items there anyway.");
  }
  await connectDb(uri);
  await ensureIndexes();

  // Only ever removes sample items, never collected ones.
  const old = await Item.find({ sourceId: /^sample-/ }).distinct("_id");
  await MetricSnapshot.deleteMany({ itemId: { $in: old } });
  await Item.deleteMany({ _id: { $in: old } });
  if (args.has("--clear")) return console.log(`Removed ${old.length} sample items.`);

  const { items, snapshots } = buildSample();
  await Item.insertMany(items);
  await MetricSnapshot.insertMany(snapshots);
  console.log(`Seeded ${items.length} sample items and ${snapshots.length} metric snapshots.`);
}

main()
  .catch((error: Error) => {
    console.error(`Seed failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(disconnectDb);
