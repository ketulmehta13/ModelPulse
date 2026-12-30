import { z } from "zod";
import { AI_TAGS, DAY_MS, ITEM_TYPES, type AiTag } from "./constants";
import { findFramework, findGroup, findLanguage } from "./frameworks";
import { findComputer } from "./hardware";

export const WINDOWS = { "24h": 1, "7d": 7, "30d": 30 } as const;
export type Window = keyof typeof WINDOWS;

/** Topics from a link or the browser, as "agents,vision": known ones only, each once, in the fixed order. */
export function parseTopics(text: string): AiTag[] {
  const wanted = text.split(",");
  return AI_TAGS.filter((tag) => wanted.includes(tag));
}
export const joinTopics = (topics: AiTag[]) => parseTopics(topics.join(",")).join(",");

// Anything unknown in the URL is ignored rather than causing an error.
const filterSchema = z.object({
  q: z.string().trim().min(1).max(80).optional().catch(undefined),
  type: z.enum(ITEM_TYPES).optional().catch(undefined),
  tag: z.enum(AI_TAGS).optional().catch(undefined),
  /** Items with any of these tags, as "agents,vision". */
  topics: z.string().transform((text) => parseTopics(text).join(",") || undefined).optional().catch(undefined),
  license: z.string().regex(/^[\w.+-]{1,60}$/).optional().catch(undefined),
  open: z.literal("1").optional().catch(undefined),
  /** Only papers with public code. */
  code: z.literal("1").optional().catch(undefined),
  window: z.enum(["24h", "7d", "30d"]).optional().catch(undefined),
  /** Only models that a computer from lib/hardware.ts can run. */
  fits: z.string().refine((id) => Boolean(findComputer(id))).optional().catch(undefined),
  /** Only repos in this programming language. */
  stack: z.string().refine((id) => Boolean(findLanguage(id))).optional().catch(undefined),
  /** Only repos that name this framework or, for a group of frameworks, the frameworks themselves. */
  framework: z.string().refine((id) => Boolean(findFramework(id) ?? findGroup(id))).optional().catch(undefined),
  /** Only items found after this time, in milliseconds. */
  since: z.string().regex(/^\d{12,13}$/).optional().catch(undefined),
  // Trending first unless this is set.
  sort: z.literal("new").optional().catch(undefined),
});
export type Filters = z.infer<typeof filterSchema>;

export type SearchParams = Record<string, string | string[] | undefined>;
export const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function parseFilters(params: unknown): Filters {
  const source = params && typeof params === "object" ? (params as SearchParams) : {};
  return filterSchema.parse(Object.fromEntries(Object.entries(source).map(([key, value]) => [key, first(value)])));
}

/** A page address with the filters that are set. */
export function withFilters(path: string, filters: Filters, cursor?: string): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, cursor })) if (value) query.set(key, value);
  return query.size ? `${path}?${query}` : path;
}

export const windowStart = (window: Window, now: Date) => new Date(now.getTime() - WINDOWS[window] * DAY_MS);
