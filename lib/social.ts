import type { ItemType } from "./constants";
import { formatCompact, itemPath, metricWord, TYPE_INFO } from "./display";
import { siteUrl } from "./site";

export interface PostItem { type: ItemType; title: string; slug: string; growth: number }

const HEADING = "Trending in AI today";
const CLOSING = "Explained in plain English:";
const letters = new Intl.Segmenter("en", { granularity: "grapheme" });
export const lengthOf = (text: string) => [...letters.segment(text)].length;
const shorten = (text: string, max: number) =>
  lengthOf(text) <= max ? text : `${[...letters.segment(text)].slice(0, max - 1).map(({ segment }) => segment).join("").trimEnd()}…`;

const lineOf = (item: PostItem, max: number) => ({
  label: `${TYPE_INFO[item.type].label}: `,
  title: shorten(item.title.replace(/\s+/g, " "), max),
  growth: ` (+${formatCompact(item.growth)} ${metricWord(item.type, item.growth)} this week)`,
  url: siteUrl(itemPath(item)),
});

/** Plain text with a link below each name. Mastodon counts every link as 23 letters, so this stays under its 500. */
export const mastodonText = (items: PostItem[]) => [
  HEADING, ...items.map((item) => { const { label, title, growth, url } = lineOf(item, 70); return `${label}${title}${growth}\n${url}`; }), "#AI #OpenSource",
].join("\n\n");

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const telegramHtml = (items: PostItem[]) => [
  `<b>${HEADING}</b>`,
  ...items.map((item) => { const { label, title, growth, url } = lineOf(item, 120); return `${label}<a href="${escapeHtml(url)}">${escapeHtml(title)}</a>${growth}`; }),
  `${CLOSING} ${escapeHtml(siteUrl("/"))}`,
].join("\n\n");

/** Bluesky allows 300 letters and marks links by their place in the text, counted in bytes. */
export function blueskyPost(items: PostItem[]) {
  const bytes = (text: string) => new TextEncoder().encode(text).length;
  const site = new URL(siteUrl("/")).host;
  let text = HEADING;
  const facets: { index: { byteStart: number; byteEnd: number }; features: { $type: "app.bsky.richtext.facet#link"; uri: string }[] }[] = [];
  const link = (shown: string, uri: string) => {
    const byteStart = bytes(text);
    text += shown;
    facets.push({ index: { byteStart, byteEnd: bytes(text) }, features: [{ $type: "app.bsky.richtext.facet#link", uri }] });
  };
  for (const item of items) {
    const { label, title, growth, url } = lineOf(item, 38);
    text += `\n\n${label}`;
    link(title, url);
    text += growth;
  }
  text += `\n\n${CLOSING} `;
  link(site, siteUrl("/"));
  return { text, facets };
}
