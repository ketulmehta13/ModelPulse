import { z } from "zod";
import { DAY_MS } from "../../lib/constants";
import { getJson, HttpError, huggingfaceHeaders } from "../../lib/http";
import { lookUp } from "../refresh";
import { excerpt, squash } from "../text";
import type { Adapter } from "../types";

// Docs: https://huggingface.co/docs/hub/api (checked against live responses, December 2026)
const API = "https://huggingface.co/api/daily_papers";
const DAYS = 8; // today and the last 7
const LIMIT = 100; // busiest days have around 60
const TRENDING = 50;

const GITHUB_REPO = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/;

const entrySchema = z.object({
  paper: z.object({
    id: z.string().regex(/^\d{4}\.\d{4,5}$/),
    title: z.string().min(1),
    summary: z.string().min(1),
    upvotes: z.number().int().nonnegative(),
    publishedAt: z.iso.datetime(),
    githubRepo: z.string().optional(),
    authors: z.array(z.object({ name: z.string(), hidden: z.boolean().optional() })),
  }),
});

/** Papers people are looking at now, also when they came out long ago. Without them, the newest ones still come in. */
async function trending(): Promise<unknown[]> {
  try {
    return z.array(z.unknown()).parse(await getJson(`${API}?sort=trending&limit=${TRENDING}`, huggingfaceHeaders()));
  } catch (error) {
    console.warn(`huggingface-papers: trending: ${(error as Error).message}`);
    return [];
  }
}

export const huggingfacePapers: Adapter = {
  name: "huggingface-papers",
  source: "arxiv", // same source and id as the arXiv adapter, so the two merge

  async collect() {
    const dates = Array.from({ length: DAYS }, (_, i) => new Date(Date.now() - i * DAY_MS).toISOString().slice(0, 10));
    const days = await Promise.all(
      dates.map(async (date, daysAgo) => {
        try {
          return z.array(z.unknown()).parse(await getJson(`${API}?date=${date}&limit=${LIMIT}`, huggingfaceHeaders()));
        } catch (error) {
          // Shortly after midnight UTC the new day isn't open yet, and asking for it is an error.
          if (daysAgo === 0 && error instanceof HttpError && error.status === 400) return [];
          throw error;
        }
      }),
    );
    return [...days.flat(), ...(await trending())];
  },

  refreshes: "paper",
  // Papers that nobody shared on Hugging Face aren't there. They still exist on arXiv, so none of them is gone.
  async refresh(ids) {
    const { found } = await lookUp("huggingface-papers", ids, async (id) => ({ paper: await getJson(`https://huggingface.co/api/papers/${id}`, huggingfaceHeaders()) }), [404]);
    return { found, gone: [] };
  },

  normalize(raw) {
    const { paper } = entrySchema.parse(raw);
    const abstract = squash(paper.summary);
    return {
      type: "paper",
      source: "arxiv",
      sourceId: paper.id,
      title: squash(paper.title),
      url: `https://arxiv.org/abs/${paper.id}`,
      orgOrAuthors: paper.authors.filter((author) => !author.hidden).map((author) => squash(author.name)),
      description: excerpt(abstract),
      abstract,
      tags: [],
      metrics: { upvotes: paper.upvotes },
      arxivIds: [],
      githubRepo: GITHUB_REPO.exec(paper.githubRepo ?? "")?.[1],
      publishedAt: new Date(paper.publishedAt),
    };
  },
};
