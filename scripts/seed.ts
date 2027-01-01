import { connectDb, disconnectDb } from "../lib/db";
import { env } from "../lib/env";
import { saveMonthly } from "../ingest/monthly";
import { DailyHistory, ensureIndexes, Item, MetricSnapshot, ModelPrice, PriceHistory } from "../lib/models";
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
  const old = await Item.find({ $or: [{ sourceId: /^sample-/ }, { url: /^https:\/\/example\.com\// }] }).distinct("_id");
  await MetricSnapshot.deleteMany({ itemId: { $in: old } });
  await DailyHistory.deleteMany({ itemId: { $in: old } });
  await Item.deleteMany({ _id: { $in: old } });
  await Promise.all([ModelPrice.deleteMany({ key: /^sample-/ }), PriceHistory.deleteMany({ key: /^sample-/ })]);
  if (args.has("--clear")) return console.log(`Removed ${old.length} sample items.`);

  const sample = buildSample();
  // LangChain has its real name here, so ingest may have stored it already.
  const known = new Set(await Item.find({ sourceId: { $in: sample.items.map((item) => item.sourceId) } }).distinct("sourceId"));
  const items = sample.items.filter((item) => !known.has(item.sourceId));
  const added = new Set(items.map((item) => String(item._id)));
  const snapshots = sample.snapshots.filter((snapshot) => added.has(String(snapshot.itemId)));
  await Item.insertMany(items);
  await MetricSnapshot.insertMany(snapshots);
  // A renamed project: its old address leads to the new one.
  await Item.create({
    type: "repo", source: "github", sourceId: "sample-stacks/old-name", title: "old-name", slug: "sample-stacks-old-name-repo", url: "https://example.com/old-name",
    status: "hidden", movedTo: "sample-stacks-tinyserve-repo", publishedAt: new Date(), firstSeenAt: new Date(), lastSeenAt: new Date(),
  });
  await DailyHistory.insertMany(sample.history.filter(({ itemId }) => added.has(String(itemId))));
  await ModelPrice.insertMany(sample.prices);
  await PriceHistory.insertMany(sample.priceHistory);
  // On a real database the report belongs to ingest.
  if (isLocal(uri)) await saveMonthly(new Date());
  console.log(`Seeded ${items.length} sample items and ${snapshots.length} metric snapshots.`);
}

main()
  .catch((error: Error) => {
    console.error(`Seed failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(disconnectDb);
