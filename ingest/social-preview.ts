import { connectDb, disconnectDb } from "../lib/db";
import { blueskyPost, lengthOf, mastodonText, telegramHtml } from "../lib/social";
import { getNetworks, pickItems } from "./social";

// Shows what would be posted now. Sends and saves nothing.
await connectDb();
const items = await pickItems();
const { text } = blueskyPost(items);
console.log(`Networks with keys: ${getNetworks().map(({ name }) => name).join(", ") || "none"}\n`);
console.log(`--- Bluesky (${lengthOf(text)} of 300) ---\n${text}\n\n--- Mastodon ---\n${mastodonText(items)}\n\n--- Telegram ---\n${telegramHtml(items)}`);
await disconnectDb();
