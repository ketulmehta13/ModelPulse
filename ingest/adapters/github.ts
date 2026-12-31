import { z } from "zod";
import { DAY_MS } from "../../lib/constants";
import { env } from "../../lib/env";
import { FRAMEWORK_REPOS, frameworksIn, LANGUAGES } from "../../lib/frameworks";
import { getJson, HttpError } from "../../lib/http";
import { keepRelevant } from "../relevance";
import { lookUp } from "../refresh";
import { excerpt, findArxivIds } from "../text";
import type { Adapter } from "../types";

// Docs: https://docs.github.com/en/rest/search/search#search-repositories (checked against live responses, December 2026)
const API = "https://api.github.com";
const TOPICS = ["llm", "ai-agent", "ai-agents", "rag", "diffusion"];
const CREATED_WITHIN_DAYS = 30;
const MIN_STARS = 10;
/** Popular repos are also searched by language, because many have no topics at all. */
const POPULAR_WITHIN_DAYS = 90;
const POPULAR_STARS = 1_000;
const REPOS_AT_ONCE = 8;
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

function githubHeaders(): Record<string, string> {
  const token = env().GH_SEARCH_TOKEN;
  return {
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    ...(token && { authorization: `Bearer ${token}` }),
  };
}

/** One search at a time, as GitHub recommends. Rate limits are waited out in getJson. */
async function searchAll(queries: string[], pages = 1): Promise<unknown[]> {
  const headers = githubHeaders();
  const repos: unknown[] = [];
  for (const q of queries) {
    for (let page = 1; page <= pages; page++) {
      const params = new URLSearchParams({ q, sort: "stars", order: "desc", per_page: String(PER_PAGE), page: String(page) });
      const { items } = z.object({ items: z.array(z.unknown()) }).parse(await getJson(`${API}/search/repositories?${params}`, headers));
      repos.push(...items);
      if (items.length < PER_PAGE) break;
    }
  }
  return repos;
}

/** Undefined when the repo is gone or blocked. A renamed one is found under its new name. */
async function loadRepo(name: string): Promise<unknown> {
  try {
    return await getJson(`${API}/repos/${name}`, githubHeaders());
  } catch (error) {
    if (error instanceof HttpError && [404, 451].includes(error.status)) return undefined;
    throw error;
  }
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

  /** One request each: a search for several names fails as a whole when one of them is gone or renamed. */
  async collectByIds(names) {
    const found: unknown[] = [];
    try {
      for (let i = 0; i < names.length; i += REPOS_AT_ONCE) {
        found.push(...(await Promise.all(names.slice(i, i + REPOS_AT_ONCE).map(loadRepo))).filter(Boolean));
      }
    } catch (error) {
      // Such as a used-up limit. What came before it is still good, and the next run asks for the rest.
      console.warn(`github: stopped after ${found.length} of ${names.length} repos: ${(error as Error).message}`);
    }
    return found;
  },

  refreshes: "repo",
  // 451: blocked for legal reasons.
  refresh: (names) => lookUp("github", names, (name) => getJson(`${API}/repos/${name}`, githubHeaders()), [404, 451]),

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
