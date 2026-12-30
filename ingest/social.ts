import type { Types } from "mongoose";
import { DAY_MS, ITEM_TYPES, type ItemType } from "../lib/constants";
import { env } from "../lib/env";
import { HttpError, postJson } from "../lib/http";
import { Item, SocialPost } from "../lib/models";
import { blueskyPost, mastodonText, telegramHtml, type PostItem } from "../lib/social";

/** Posts go out in the first run after this hour (UTC): afternoon in Europe, morning in America, evening in India. */
const FROM_HOUR = 13;
/** An item is not posted again within this time. */
const REST_DAYS = 14;

export interface Network { name: string; send(items: PostItem[], day: string): Promise<void> }

const bluesky = (identifier: string, password: string): Network => ({
  name: "bluesky",
  // Docs: https://docs.bsky.app/docs/advanced-guides/posts
  async send(items) {
    const api = "https://bsky.social/xrpc";
    const { accessJwt, did } = await postJson(`${api}/com.atproto.server.createSession`, {}, { identifier, password }) as { accessJwt: string; did: string };
    const record = { $type: "app.bsky.feed.post", ...blueskyPost(items), langs: ["en"], createdAt: new Date().toISOString() };
    await postJson(`${api}/com.atproto.repo.createRecord`, { authorization: `Bearer ${accessJwt}` }, { repo: did, collection: "app.bsky.feed.post", record });
  },
});

const mastodon = (server: string, token: string): Network => ({
  name: "mastodon",
  // Docs: https://docs.joinmastodon.org/methods/statuses/#create
  send: async (items, day) => void await postJson(new URL("/api/v1/statuses", server).href,
    { authorization: `Bearer ${token}`, "idempotency-key": `modelpulse-${day}` }, { status: mastodonText(items), language: "en" }),
});

const telegram = (token: string, chat: string): Network => ({
  name: "telegram",
  // Docs: https://core.telegram.org/bots/api#sendmessage
  send: async (items) => void await postJson(`https://api.telegram.org/bot${token}/sendMessage`, {},
    { chat_id: chat, text: telegramHtml(items), parse_mode: "HTML", link_preview_options: { is_disabled: true } }),
});

/** The networks that have both their keys. None are set at first, and then nothing is posted. */
export function getNetworks(): Network[] {
  const { BLUESKY_HANDLE, BLUESKY_APP_PASSWORD, MASTODON_URL, MASTODON_TOKEN, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = env();
  return [
    ...(BLUESKY_HANDLE && BLUESKY_APP_PASSWORD ? [bluesky(BLUESKY_HANDLE.replace(/^@/, ""), BLUESKY_APP_PASSWORD)] : []),
    ...(MASTODON_URL && MASTODON_TOKEN ? [mastodon(MASTODON_URL, MASTODON_TOKEN)] : []),
    ...(TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID ? [telegram(TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID)] : []),
  ];
}

type Pick = PostItem & { id: Types.ObjectId };

/** The top trending model, paper and repo that have a summary and were not posted lately. */
export async function pickItems(posted: Types.ObjectId[] = []): Promise<Pick[]> {
  const found = await Promise.all(ITEM_TYPES.map((type: ItemType) =>
    Item.findOne({ type, status: "active", _id: { $nin: posted }, "ai.summary": { $exists: true }, "trend.delta7d": { $gt: 0 } })
      .sort({ "trend.score": -1, _id: -1 }).select("type title slug trend").lean()));
  return found.flatMap((item) => (item ? [{ id: item._id, type: item.type, title: item.title, slug: item.slug, growth: item.trend?.delta7d ?? 0 }] : []));
}

/** Posts once a day to every network. A problem with one never stops the others, or the run. */
export async function postDaily(networks: Network[], now: Date): Promise<Record<string, string>> {
  const report: Record<string, string> = {};
  if (now.getUTCHours() < FROM_HOUR) return report;
  const day = now.toISOString().slice(0, 10);
  for (const { name, send } of networks) {
    const recent = await SocialPost.find({ network: name, at: { $gte: new Date(now.getTime() - REST_DAYS * DAY_MS) } }).select("day itemIds").lean();
    if (recent.some((post) => post.day === day)) continue;
    const items = await pickItems(recent.flatMap(({ itemIds }) => itemIds));
    if (!items.length) continue;
    try {
      await SocialPost.create({ day, network: name, at: now, itemIds: items.map(({ id }) => id) });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) continue; // another run was first
      throw error;
    }
    try {
      await send(items, day);
      report[name] = "posted";
    } catch (error) {
      // Refused for certain, so the next run may try again. After a timeout it may have arrived, and twice is worse than not at all.
      const refused = error instanceof HttpError && error.status < 500;
      if (refused) await SocialPost.deleteOne({ day, network: name });
      // The message holds a status and a host only, never a key.
      report[name] = `failed: ${refused ? error.message : "no answer"}`;
    }
  }
  return report;
}
