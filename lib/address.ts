import { AI_TAGS, type AiTag } from "./constants";
import type { Filters } from "./filters";

// Apart from filters.ts, so that browsers don't have to download what checks the filters on the server.

/** Topics from a link or the browser, as "agents,vision": known ones only, each once, in the fixed order. */
export function parseTopics(text: string): AiTag[] {
  const wanted = text.split(",");
  return AI_TAGS.filter((tag) => wanted.includes(tag));
}
export const joinTopics = (topics: AiTag[]) => parseTopics(topics.join(",")).join(",");

/** A page address with the filters that are set. */
export function withFilters(path: string, filters: Filters, cursor?: string): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, cursor })) if (value) query.set(key, value);
  return query.size ? `${path}?${query}` : path;
}
