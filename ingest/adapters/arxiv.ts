import { XMLParser } from "fast-xml-parser";
import { z } from "zod";
import { fetchOnce, withRetry } from "../http";
import { excerpt, squash } from "../text";
import type { Adapter } from "../types";

// Docs: https://info.arxiv.org/help/api/user-manual.html (checked against live responses, December 2026)
const CATEGORIES = ["cs.AI", "cs.CL", "cs.LG", "cs.CV"];
const MAX_RESULTS = 200;
// arXiv asks for at least 3 seconds between requests. One run makes one request,
// so this only matters for retries, which wait 3s, 6s and 12s.
const MIN_GAP_MS = 3_000;

const API = `https://export.arxiv.org/api/query?${new URLSearchParams({
  search_query: CATEGORIES.map((category) => `cat:${category}`).join(" OR "),
  sortBy: "submittedDate",
  sortOrder: "descending",
  start: "0",
  max_results: String(MAX_RESULTS),
})}`;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@",
  parseTagValue: false, // keep "1984" a title, not a number
  isArray: (name) => ["entry", "author", "category"].includes(name),
});

const entrySchema = z.object({
  id: z.string().regex(/\/abs\/\d{4}\.\d{4,5}(v\d+)?$/),
  title: z.string().min(1),
  summary: z.string().min(1),
  published: z.iso.datetime(),
  author: z.array(z.object({ name: z.string() })).min(1),
  category: z.array(z.object({ "@term": z.string() })).default([]),
});

export function parseFeed(xml: string): unknown[] {
  const { feed } = z.object({ feed: z.object({ entry: z.array(z.unknown()).default([]) }) }).parse(parser.parse(xml));
  // These categories are never empty, so an empty feed is a hiccup on their side.
  if (feed.entry.length === 0) throw new Error("arXiv returned an empty feed");
  return feed.entry;
}

export const arxiv: Adapter = {
  name: "arxiv",
  source: "arxiv",

  collect: () => withRetry(async () => parseFeed(await (await fetchOnce(API)).text()), { baseMs: MIN_GAP_MS }),

  normalize(raw) {
    const entry = entrySchema.parse(raw);
    const id = /\/abs\/([\d.]+)/.exec(entry.id)![1]!; // without the version
    const abstract = squash(entry.summary);
    return {
      type: "paper",
      source: "arxiv",
      sourceId: id,
      title: squash(entry.title),
      url: `https://arxiv.org/abs/${id}`,
      orgOrAuthors: entry.author.map((author) => squash(author.name)),
      description: excerpt(abstract),
      abstract,
      tags: entry.category.map((category) => category["@term"]),
      metrics: {},
      arxivIds: [],
      publishedAt: new Date(entry.published),
    };
  },
};
