import { z } from "zod";
import { DAY_MS } from "../../lib/constants";
import { env } from "../../lib/env";
import { FRAMEWORK_REPOS, frameworksIn, LANGUAGES } from "../../lib/frameworks";
import { getJson } from "../../lib/http";
import { keepRelevant } from "../relevance";
import { excerpt, findArxivIds } from "../text";
import type { Adapter } from "../types";

// Docs: https://docs.github.com/en/rest/search/search#search-repositories (checked against live responses, December 2026)
const API = "https://api.github.com/search/repositories";
const TOPICS = ["llm", "ai-agent", "ai-agents", "rag", "diffusion"];
const CREATED_WITHIN_DAYS = 30;
const MIN_STARS = 10;
/** Popular repos are also searched by language, because many have no topics at all. */
const POPULAR_WITHIN_DAYS = 90;
const POPULAR_STARS = 1_000;
const NAMES_PER_SEARCH = 60;
const PER_PAGE = 100;
/** GitHub gives at most this many pages of 100. */
const MAX_PAGES = 10;

const repoSchema = z.object({
  full_name: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  name: z.string().min(1),
  owner: z.object({ login: z.string().min(1) }),
  description: z.string().nullable(),
  homepage: z.string().nullable(),
  stargazers_count: z.number().int().nonnegative(),
  topics: z.array(z.string()).default([]),
  language: z.string().nullish(),
  license: z.object({ spdx_id: z.string().nullable() }).nullable(),
  created_at: z.iso.datetime(),
  fork: z.boolean(),
  archived: z.boolean(),
  private: z.literal(false),
});

const candidateSchema = z.object({
  full_name: z.string(), name: z.string(), description: z.string().nullable(), topics: z.array(z.string()).default([]),
});

const createdSince = (days: number) => `created:>=${new Date(Date.now() - days * DAY_MS).toISOString().slice(0, 10)}`;

/** One search at a time, as GitHub recommends. Rate limits are waited out in getJson. */
async function searchAll(queries: string[], pages = 1): Promise<unknown[]> {
  const token = env().GH_SEARCH_TOKEN;
  const headers: Record<string, string> = {
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    ...(token && { authorization: `Bearer ${token}` }),
  };
  const repos: unknown[] = [];
  for (const q of queries) {
    for (let page = 1; page <= pages; page++) {
      const params = new URLSearchParams({ q, sort: "stars", order: "desc", per_page: String(PER_PAGE), page: String(page) });
      const { items } = z.object({ items: z.array(z.unknown()) }).parse(await getJson(`${API}?${params}`, headers));
      repos.push(...items);
      if (items.length < PER_PAGE) break;
    }
  }
  return repos;
}

/** Popular new repos in the languages visitors can choose, without the ones that have nothing to do with AI or building software. */
async function popular(): Promise<unknown[]> {
  const found = await searchAll(
    LANGUAGES.map(({ name }) => `language:"${name}" ${createdSince(POPULAR_WITHIN_DAYS)} stars:>=${POPULAR_STARS}`), MAX_PAGES,
  );
  // One in an unexpected shape goes on to normalize(), which reports it.
  const readable = found.map((raw) => ({ raw, ...candidateSchema.safeParse(raw).data }));
  const kept = await keepRelevant(readable.flatMap(({ raw, full_name, name, description = null, topics }) =>
    full_name !== undefined && name !== undefined ? [{ raw, full_name, name, description, topics }] : []));
  return [...readable.filter((repo) => repo.full_name === undefined), ...kept].map(({ raw }) => raw);
}

export const github: Adapter = {
  name: "github",
  source: "github",

  async collect() {
    const tagged = await searchAll(TOPICS.map((topic) => `topic:${topic} ${createdSince(CREATED_WITHIN_DAYS)}`));
    return [...tagged, ...(await popular()), ...(await this.collectByIds!(FRAMEWORK_REPOS))];
  },

  collectByIds(names) {
    const batches = Array.from({ length: Math.ceil(names.length / NAMES_PER_SEARCH) }, (_, i) =>
      names.slice(i * NAMES_PER_SEARCH, (i + 1) * NAMES_PER_SEARCH));
    return searchAll(batches.map((batch) => batch.map((name) => `repo:${name}`).join(" ")));
  },

  normalize(raw) {
    const repo = repoSchema.parse(raw);
    if (repo.fork || repo.archived || repo.stargazers_count < MIN_STARS) return null;

    const spdx = repo.license?.spdx_id;
    const description = excerpt(repo.description ?? "");
    const named = { sourceId: repo.full_name, title: repo.name, description, tags: repo.topics };
    return {
      type: "repo",
      source: "github",
      ...named,
      url: `https://github.com/${repo.full_name}`,
      orgOrAuthors: [repo.owner.login],
      stack: repo.language?.toLowerCase(),
      frameworks: frameworksIn(named),
      // Lower case matches Hugging Face, so one license filter covers both.
      license: spdx === "NOASSERTION" ? "other" : spdx?.toLowerCase(),
      metrics: { stars: repo.stargazers_count },
      arxivIds: findArxivIds(`${repo.description ?? ""} ${repo.homepage ?? ""}`),
      publishedAt: new Date(repo.created_at),
    };
  },
};
