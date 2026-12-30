import { DAY_MS, type AiTag, type ItemType } from "./constants";

export const TYPE_INFO: Record<ItemType, { label: string; plural: string; path: string; open: string; metric: string }> = {
  model: { label: "Model", plural: "Models", path: "/models", open: "View on Hugging Face", metric: "Likes" },
  paper: { label: "Paper", plural: "Papers", path: "/papers", open: "Read on arXiv", metric: "Upvotes" },
  repo: { label: "Repo", plural: "Repos", path: "/repos", open: "View on GitHub", metric: "Stars" },
};

/** "likes", or "like" for exactly one. */
export const metricWord = (type: ItemType, count: number) => TYPE_INFO[type].metric.toLowerCase().slice(0, count === 1 ? -1 : undefined);

/** How many times over a number grew: "4.3×". Rounded down, so it never claims more than is true. */
export function formatTimes(now: number, then: number): string {
  const times = now / Math.max(1, then);
  return `${times < 10 ? (Math.floor(times * 10) / 10).toFixed(1) : formatNumber(Math.floor(times))}×`;
}

export const itemPath = (item: { type: ItemType; slug: string }) => `${TYPE_INFO[item.type].path}/${item.slug}`;
export const codeUrl = (githubRepo: string) => `https://github.com/${githubRepo}`;
export const tagPath = (tag: AiTag) => `/tag/${tag}`;

export function tagLabel(tag: AiTag): string {
  if (tag === "llm" || tag === "rag") return tag.toUpperCase();
  const words = tag.replaceAll("-", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en");
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export const formatCompact = (value: number) => compact.format(value);
export const formatNumber = (value: number) => full.format(value);
export const formatDate = (date: Date | string | number) => day.format(new Date(date));

const HOUR_MS = DAY_MS / 24;
const relative = new Intl.RelativeTimeFormat("en", { numeric: "always" });

/** "just now", "5 minutes ago", "3 hours ago", "2 days ago", and the date itself after 30 days. */
export function timeAgo(date: Date | string | number, now: number): string {
  const age = now - new Date(date).getTime();
  if (age < 60_000) return "just now";
  if (age < HOUR_MS) return relative.format(-Math.floor(age / 60_000), "minute");
  if (age < DAY_MS) return relative.format(-Math.floor(age / HOUR_MS), "hour");
  if (age < 30 * DAY_MS) return relative.format(-Math.floor(age / DAY_MS), "day");
  return formatDate(date);
}

/** "Ada Lovelace", "Ada Lovelace and Alan Turing", "Ada Lovelace and 4 more" */
export function formatOwners(owners: string[]): string {
  if (owners.length <= 2) return owners.join(" and ");
  return `${owners[0]} and ${owners.length - 1} more`;
}
