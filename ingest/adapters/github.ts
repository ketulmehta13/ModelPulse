import { z } from "zod";
import { DAY_MS } from "../../lib/constants";
import { env } from "../../lib/env";
import { getJson } from "../http";
import { excerpt, findArxivIds } from "../text";
import type { Adapter } from "../types";

// Docs: https://docs.github.com/en/rest/search/search#search-repositories (checked against live responses, December 2026)
const API = "https://api.github.com/search/repositories";
const TOPICS = ["llm", "ai-agent", "ai-agents", "rag", "diffusion"];
const CREATED_WITHIN_DAYS = 30;
const MIN_STARS = 10;

const repoSchema = z.object({
  full_name: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  name: z.string().min(1),
  owner: z.object({ login: z.string().min(1) }),
  description: z.string().nullable(),
  homepage: z.string().nullable(),
  stargazers_count: z.number().int().nonnegative(),
  topics: z.array(z.string()).default([]),
  license: z.object({ spdx_id: z.string().nullable() }).nullable(),
  created_at: z.iso.datetime(),
  fork: z.boolean(),
  archived: z.boolean(),
  private: z.literal(false),
});

export const github: Adapter = {
  name: "github",
  source: "github",

  async collect() {
    const token = env().GH_SEARCH_TOKEN;
    const headers: Record<string, string> = {
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      ...(token && { authorization: `Bearer ${token}` }),
    };
    const since = new Date(Date.now() - CREATED_WITHIN_DAYS * DAY_MS).toISOString().slice(0, 10);
    const repos: unknown[] = [];
    // One at a time, as GitHub recommends. Rate limits are waited out in getJson.
    for (const topic of TOPICS) {
      const query = new URLSearchParams({
        q: `topic:${topic} created:>=${since}`, sort: "stars", order: "desc", per_page: "100",
      });
      const page = z.object({ items: z.array(z.unknown()) }).parse(await getJson(`${API}?${query}`, headers));
      repos.push(...page.items);
    }
    return repos;
  },

  normalize(raw) {
    const repo = repoSchema.parse(raw);
    if (repo.fork || repo.archived || repo.stargazers_count < MIN_STARS) return null;

    const spdx = repo.license?.spdx_id;
    return {
      type: "repo",
      source: "github",
      sourceId: repo.full_name,
      title: repo.name,
      url: `https://github.com/${repo.full_name}`,
      orgOrAuthors: [repo.owner.login],
      description: excerpt(repo.description ?? ""),
      tags: repo.topics,
      // Lower case matches Hugging Face, so one license filter covers both.
      license: spdx === "NOASSERTION" ? "other" : spdx?.toLowerCase(),
      metrics: { stars: repo.stargazers_count },
      arxivIds: findArxivIds(`${repo.description ?? ""} ${repo.homepage ?? ""}`),
      publishedAt: new Date(repo.created_at),
    };
  },
};
