import type { ItemType } from "./constants";
import { siteUrl } from "./site";

export interface Feed {
  /** Its file name, without ".xml". */
  file: string;
  title: string;
  text: string;
  type?: ItemType;
}

/** The feeds people can follow in a news reader. `/rss` explains them. */
export const FEEDS: Feed[] = [
  { file: "all", title: "Everything trending in AI", text: "Models, papers and repos together" },
  { file: "models", title: "Trending AI models", text: "New models that people like", type: "model" },
  { file: "papers", title: "Trending AI papers", text: "New research, explained simply", type: "paper" },
  { file: "repos", title: "Trending AI repos", text: "New open-source projects that are taking off", type: "repo" },
  { file: "weekly", title: "Weekly AI digest", text: "One message a week with the fastest growers" },
];
export const feedPath = (file: string) => `/feed/${file}.xml`;
export const findFeed = (name: string): Feed | undefined => FEEDS.find(({ file }) => `${file}.xml` === name);

export interface FeedEntry {
  title: string;
  path: string;
  date: Date;
  /** Plain text, or HTML that is already safe. */
  text?: string;
  html?: string;
  categories?: string[];
}

/** Safe in XML and in HTML. Control characters are not allowed in XML at all, so they are dropped. */
export const escapeText = (text: string) =>
  text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").toWellFormed()
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** An RSS 2.0 file. */
export function rss({ file, title, text }: Feed, entries: FeedEntry[]): string {
  const items = entries.map(({ title, path, date, text = "", html, categories = [] }) => `<item>
<title>${escapeText(title)}</title>
<link>${escapeText(siteUrl(path))}</link>
<guid isPermaLink="true">${escapeText(siteUrl(path))}</guid>
<pubDate>${date.toUTCString()}</pubDate>
<description>${escapeText(html ?? `<p>${escapeText(text)}</p>`)}</description>${categories.map((name) => `\n<category>${escapeText(name)}</category>`).join("")}
</item>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>ModelPulse: ${escapeText(title)}</title>
<link>${siteUrl("/")}</link>
<description>${escapeText(text)}</description>
<language>en</language>
<ttl>120</ttl>
<atom:link href="${siteUrl(feedPath(file))}" rel="self" type="application/rss+xml"/>
${items.join("\n")}
</channel>
</rss>
`;
}
