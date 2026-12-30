import { DAY_MS, ITEM_TYPES } from "@/lib/constants";
import { formatDate, formatNumber, itemPath, metricWord, tagLabel, TYPE_INFO } from "@/lib/display";
import { escapeText, FEEDS, findFeed, rss, type FeedEntry } from "@/lib/feed";
import { getDigest, getDigestWeeks, listItems, type CardData } from "@/lib/queries";
import { siteUrl } from "@/lib/site";
import { weekDays, weekPath } from "@/lib/week";

// Refreshed after each ingest; the hour is the fallback.
export const dynamic = "force-static";
export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => FEEDS.map(({ file }) => ({ name: `${file}.xml` }));

const LENGTH = 30;

function toEntry(item: CardData): FeedEntry {
  const count = `${formatNumber(item.metric)} ${metricWord(item.type, item.metric)}${item.delta7d > 0 ? `, ${formatNumber(item.delta7d)} of them this week` : ""}`;
  return {
    title: `${TYPE_INFO[item.type].label}: ${item.title}`,
    path: itemPath(item),
    // Readers sort by date. The day we found it is when it became news here.
    date: new Date(item.foundAt),
    html: `<p>${escapeText(item.text)}</p><p>${count}</p>`,
    categories: item.tags.map(tagLabel),
  };
}

/** Finished weeks only, because a message in a news reader does not change after it was read. */
async function weeklyEntries(): Promise<FeedEntry[]> {
  const weeks = (await getDigestWeeks()).slice(0, 11);
  const found = await Promise.all(weeks.map(async ({ week }) => ({ week, digest: await getDigest(week) })));
  return found.flatMap(({ week, digest }) => {
    const days = weekDays(week);
    if (!digest || digest.current || !days) return [];
    const html = ITEM_TYPES.map((type) => {
      const entries = digest.entries.filter((entry) => entry.type === type);
      return entries.length ? `<h3>Top ${TYPE_INFO[type].plural.toLowerCase()}</h3><ol>${entries.map((entry) =>
        `<li><a href="${escapeText(siteUrl(itemPath(entry)))}">${escapeText(entry.title)}</a>: ${escapeText(entry.text)}</li>`).join("")}</ol>` : "";
    }).join("");
    return [{ title: `The fastest growers, ${formatDate(days.monday)} to ${formatDate(days.sunday)}`, path: weekPath(week), date: new Date(days.sunday.getTime() + DAY_MS), html }];
  });
}

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const feed = findFeed((await params).name);
  if (!feed) return new Response("Not found", { status: 404 });
  const entries = feed.file === "weekly" ? await weeklyEntries() : (await listItems({ type: feed.type, window: "30d" }, undefined, LENGTH)).items.map(toEntry);
  return new Response(rss(feed, entries.sort((a, b) => b.date.getTime() - a.date.getTime())), { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
