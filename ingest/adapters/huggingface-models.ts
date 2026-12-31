import { z } from "zod";
import { getJson, huggingfaceHeaders } from "../../lib/http";
import { lookUp } from "../refresh";
import { parameterCount, SIZE_FIELDS, sizeSchema } from "../size";
import { excerpt } from "../text";
import type { Adapter } from "../types";

// Docs: https://huggingface.co/docs/hub/api (checked against live responses, December 2026)
const API = "https://huggingface.co/api/models";
const LIMIT = 100;
const FEEDS = ["trendingScore", "createdAt"] as const;
// Sizes come only by naming every field.
const FIELDS = ["author", "likes", "downloads", "pipeline_tag", "createdAt", "private"].map((name) => `expand[]=${name}`).join("&");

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

/** From tags such as "base_model:quantized:Qwen/Qwen4-35B". */
function baseOf(tags: string[], id: string) {
  const [, baseKind, baseModel] = tags.map((tag) => /^base_model:(quantized|finetune|adapter|merge):([\w.-]+\/[\w.-]+)$/.exec(tag)).find((match) => match && match[2] !== id) ?? [];
  return baseModel ? { baseModel, baseKind } : {};
}

export const huggingfaceModels: Adapter = {
  name: "huggingface-models",
  source: "huggingface",

  async collect() {
    const pages = await Promise.all(
      FEEDS.map(async (sort) => z.array(z.unknown()).parse(
        await getJson(`${API}?sort=${sort}&limit=${LIMIT}&${FIELDS}&${SIZE_FIELDS}`, huggingfaceHeaders()),
      )),
    );
    return pages.flat();
  },

  refreshes: "model",
  // 401: how Hugging Face answers for models that don't exist or are private.
  refresh: (ids) => lookUp("huggingface-models", ids, (id) => getJson(`${API}/${id}?${FIELDS}&${SIZE_FIELDS}`, huggingfaceHeaders()), [401, 404, 410, 451]),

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
      ...baseOf(model.tags, model.id),
      params: parameterCount(sizeSchema.parse(raw)),
      metrics: { likes: model.likes, downloads: model.downloads },
      arxivIds: [...new Set(model.tags.flatMap((tag) => ARXIV_TAG.exec(tag)?.[1] ?? []))],
      publishedAt: new Date(model.createdAt),
    };
  },
};
