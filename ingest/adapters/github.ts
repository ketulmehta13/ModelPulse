import { z } from "zod";
import { DAY_MS } from "../../lib/constants";
import { env } from "../../lib/env";
import { FRAMEWORK_REPOS, frameworksIn, LANGUAGES } from "../../lib/frameworks";
import { fetchOnce, getJson, HttpError, sleep, withRetry } from "../../lib/http";
import { keepRelevant } from "../relevance";
import { lookUp } from "../refresh";
import { excerpt, findArxivIds } from "../text";
import type { Adapter } from "../types";

// Docs: https://docs.github.com/en/rest/search/search#search-repositories (checked against live responses, December 2026)
const API = "https://api.github.com";
const TOPICS = ["llm", "ai-agent", "ai-agents", "rag", "diffusion"];
const CREATED_WITHIN_DAYS = 30;
const MIN_STARS = 10;
/** Popular repos are also searched without a topic, because many have none at all. */
const POPULAR_WITHIN_DAYS = 90;
const POPULAR_STARS = 1_000;
/** Some take off months or years after they were made. Older ones need more stars, because most of them have had their moment. */
const OLDER_WITHIN_DAYS = 365;
const OLDER_STARS = 5_000;
const OLD_WITHIN_DAYS = 3 * 365;
const OLD_STARS = 10_000;
/** From before that there are too many unrelated ones, so these must name AI as a topic. */
const OLD_TOPICS = ["ai", "llm"];
/** GitHub's own list of the day, overall and by language. Its robots.txt allows these addresses, but not the weekly ones with "?since=". */
const TRENDING = ["", "/python", "/typescript", "/javascript", "/rust", "/go", "/c++", "/swift", "/java", "/shell", "/jupyter-notebook"];
const PAGE_GAP_MS = 1_000;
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
  created_at: z.string(),
});

const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS).toISOString().slice(0, 10);
const createdSince = (days: number) => `created:>=${daysAgo(days)}`;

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

/**
 * GitHub gives at most 1,000 results for a search, so these are split by age, and by language where there are many.
 * The rest of the languages go together: a collection of agent skills often counts as Shell, or has no language at all.
 */
export function popularSearches(): string[] {
  const languages = [...LANGUAGES.map(({ name }) => `language:"${name}"`), LANGUAGES.map(({ name }) => `-language:"${name}"`).join(" ")];
  return [
    ...languages.flatMap((language) => [
      `${language} ${createdSince(POPULAR_WITHIN_DAYS)} stars:>=${POPULAR_STARS}`,
      `${language} created:${daysAgo(OLDER_WITHIN_DAYS)}..${daysAgo(POPULAR_WITHIN_DAYS + 1)} stars:>=${OLDER_STARS}`,
    ]),
    `created:${daysAgo(OLD_WITHIN_DAYS)}..${daysAgo(OLDER_WITHIN_DAYS + 1)} stars:>=${OLD_STARS}`,
    ...OLD_TOPICS.map((topic) => `topic:${topic} created:<${daysAgo(OLD_WITHIN_DAYS)} stars:>=${OLD_STARS}`),
  ];
}

/** Without the ones that have nothing to do with AI or building software. */
async function relevant(found: unknown[]): Promise<unknown[]> {
  // One in an unexpected shape goes on to normalize(), which reports it.
  const readable = found.map((raw) => ({ raw, ...candidateSchema.safeParse(raw).data }));
  const kept = await keepRelevant(readable.flatMap(({ raw, full_name, name, description = null, topics, created_at }) =>
    full_name !== undefined && name !== undefined ? [{ raw, full_name, name, description, topics, old: created_at !== undefined && created_at < daysAgo(OLDER_WITHIN_DAYS) }] : []));
  return [...readable.filter((repo) => repo.full_name === undefined), ...kept].map(({ raw }) => raw);
}

/** Repo names on a Trending page. */
export const trendingNames = (html: string): string[] =>
  [...html.matchAll(/<h2[^>]*>\s*<a\b[^>]*\bhref="\/([\w.-]+\/[\w.-]+)"/g)].map((match) => match[1]!);

/**
 * What is taking off today, also when it is too old or too small for the searches. It is a page and no API,
 * so it may change without notice. The searches still work then.
 */
async function trending(): Promise<string[]> {
  const names = new Set<string>();
  try {
    for (const path of TRENDING) {
      const html = await withRetry(async () => (await fetchOnce(`https://github.com/trending${path}`)).text(), { retries: 1 });
      for (const name of trendingNames(html)) names.add(name);
      await sleep(PAGE_GAP_MS);
    }
  } catch (error) {
    console.warn(`github trending: ${(error as Error).message}`);
  }
  if (!names.size) console.warn("github trending: no repos found, the page may have changed");
  return [...names];
}

const nameOf = (raw: unknown) => candidateSchema.safeParse(raw).data?.full_name.toLowerCase();

export const github: Adapter = {
  name: "github",
  source: "github",

  async collect() {
    const tagged = await searchAll(TOPICS.map((topic) => `topic:${topic} ${createdSince(CREATED_WITHIN_DAYS)}`));
    const found = [...tagged, ...(await relevant(await searchAll(popularSearches(), MAX_PAGES))), ...(await this.collectByIds!(FRAMEWORK_REPOS))];
    const known = new Set(found.map(nameOf));
    const rest = (await trending()).filter((name) => !known.has(name.toLowerCase()));
    return [...found, ...(await relevant(await this.collectByIds!(rest)))];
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
