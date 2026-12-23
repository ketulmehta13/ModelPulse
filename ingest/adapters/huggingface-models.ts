import { z } from "zod";
import { env } from "../../lib/env";
import { getJson } from "../http";
import { excerpt } from "../text";
import type { Adapter } from "../types";

// Docs: https://huggingface.co/docs/hub/api (checked against live responses, December 2026)
const API = "https://huggingface.co/api/models";
const LIMIT = 100;
const FEEDS = ["trendingScore", "createdAt"] as const;

const modelSchema = z.object({
  id: z.string().regex(/^[\w.-]+(\/[\w.-]+)?$/),
  author: z.string().min(1).optional(),
  likes: z.number().int().nonnegative(),
  downloads: z.number().int().nonnegative(), // last 30 days, not all time
  tags: z.array(z.string()).default([]),
  pipeline_tag: z.string().optional(),
  createdAt: z.iso.datetime(),
  private: z.literal(false).optional(),
});

const ARXIV_TAG = /^arxiv:(\d{4}\.\d{4,5})(?:v\d+)?$/i;

/** The list API has no description, so state only what the metadata says. */
function describe(task: string | undefined, owner: string | undefined, license: string | undefined): string {
  const kind = task ? `${task.replaceAll("-", " ")} model` : "model";
  const by = owner ? ` by ${owner}` : "";
  const terms = license && license !== "other" ? `, released under the ${license} license` : "";
  return excerpt(`${kind.charAt(0).toUpperCase()}${kind.slice(1)}${by}${terms}.`);
}

export const huggingfaceModels: Adapter = {
  name: "huggingface-models",
  source: "huggingface",

  async collect() {
    const token = env().HF_TOKEN;
    const headers: Record<string, string> = token ? { authorization: `Bearer ${token}` } : {};
    const pages = await Promise.all(
      FEEDS.map(async (sort) => z.array(z.unknown()).parse(
        await getJson(`${API}?sort=${sort}&limit=${LIMIT}&full=true`, headers),
      )),
    );
    return pages.flat();
  },

  normalize(raw) {
    const model = modelSchema.parse(raw);
    const [first, second] = model.id.split("/");
    const owner = model.author ?? (second ? first : undefined);
    const license = model.tags.find((tag) => tag.startsWith("license:"))?.slice("license:".length);

    // The newest feed is mostly unlabelled test uploads. Keep a model nobody has
    // liked yet only if it says what it does and how it may be used.
    if (model.likes === 0 && !(model.pipeline_tag && license)) return null;

    return {
      type: "model",
      source: "huggingface",
      sourceId: model.id,
      title: second ?? model.id,
      url: `https://huggingface.co/${model.id}`,
      orgOrAuthors: owner ? [owner] : [],
      description: describe(model.pipeline_tag, owner, license),
      // Prefixed tags (license:, arxiv:, region:, base_model:) are not topics.
      tags: [...new Set(model.tags.filter((tag) => !tag.includes(":")))].slice(0, 50),
      license,
      pipelineTag: model.pipeline_tag,
      metrics: { likes: model.likes, downloads: model.downloads },
      arxivIds: [...new Set(model.tags.flatMap((tag) => ARXIV_TAG.exec(tag)?.[1] ?? []))],
      publishedAt: new Date(model.createdAt),
    };
  },
};
