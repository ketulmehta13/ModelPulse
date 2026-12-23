import { DAY_MS, type AiTag, type ItemType } from "./constants";

export const TYPE_INFO: Record<ItemType, { label: string; plural: string; path: string; open: string; metric: string }> = {
  model: { label: "Model", plural: "Models", path: "/models", open: "View on Hugging Face", metric: "Likes" },
  paper: { label: "Paper", plural: "Papers", path: "/papers", open: "Read on arXiv", metric: "Upvotes" },
  repo: { label: "Repo", plural: "Repos", path: "/repos", open: "View on GitHub", metric: "Stars" },
};

export const itemPath = (item: { type: ItemType; slug: string }) => `${TYPE_INFO[item.type].path}/${item.slug}`;
export const tagPath = (tag: AiTag) => `/tag/${tag}`;

export function tagLabel(tag: AiTag): string {
  if (tag === "llm" || tag === "rag") return tag.toUpperCase();
  const words = tag.replaceAll("-", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en");
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const timeIst = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
const dayIst = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export const formatCompact = (value: number) => compact.format(value);
export const formatNumber = (value: number) => full.format(value);
export const formatDate = (date: Date | string) => day.format(new Date(date));

/** "14:05 IST", with the day in front once a bare time would mislead. */
export function formatTimeIst(date: Date, now = new Date()): string {
  const time = `${timeIst.format(date)} IST`;
  return now.getTime() - date.getTime() < DAY_MS ? time : `${dayIst.format(date)}, ${time}`;
}

/** "Ada Lovelace", "Ada Lovelace and Alan Turing", "Ada Lovelace and 4 more" */
export function formatOwners(owners: string[]): string {
  if (owners.length <= 2) return owners.join(" and ");
  return `${owners[0]} and ${owners.length - 1} more`;
}
