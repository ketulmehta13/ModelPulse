import { z } from "zod";
import { getJson, HttpError, huggingfaceHeaders } from "../lib/http";
import { Item } from "../lib/models";

/** What Hugging Face reads from a model's files. Added to a request with SIZE_FIELDS. */
export const sizeSchema = z.object({
  id: z.string(),
  tags: z.array(z.string()).default([]),
  safetensors: z.object({ parameters: z.record(z.string(), z.number()).optional() }).optional().catch(undefined),
  gguf: z.object({ total: z.number().optional() }).optional().catch(undefined),
});
export const SIZE_FIELDS = "expand[]=tags&expand[]=safetensors&expand[]=gguf";

// Formats that hold one parameter per number. Packed formats (U8, I32...) hold several, or helper values.
const PLAIN = new Set(["F64", "F32", "F16", "BF16", "F8_E4M3", "F8_E5M2"]);
const ADD_ON = /^(lora|peft|adapter|adapters|base_model:adapter:.*)$/i;
const NAMED_SIZE = /(?<![\da-z.])(\d+(?:\.\d+)?)([bm])(?![b-z])/gi;

/** The size in a name like "Qwen4-35B-A3B", or undefined. The largest wins: the others are parts of it. */
function namedSize(id: string): number | undefined {
  const sizes = [...id.split("/").at(-1)!.matchAll(NAMED_SIZE)].map(([, size, unit]) => Number(size) * (unit!.toLowerCase() === "b" ? 1e9 : 1e6));
  return sizes.length ? Math.max(...sizes) : undefined;
}

/** How many parameters a model has, or undefined when the source's numbers are missing or can't be right. */
export function parameterCount({ id, tags, safetensors, gguf }: z.infer<typeof sizeSchema>): number | undefined {
  // An add-on is small, but needs the whole model it belongs to.
  if (tags.some((tag) => ADD_ON.test(tag))) return undefined;

  const formats = Object.entries(safetensors?.parameters ?? {});
  const total = formats.reduce((sum, [, count]) => sum + count, 0);
  const plain = formats.reduce((sum, [format, count]) => sum + (PLAIN.has(format) ? count : 0), 0);
  const fromGguf = !(plain > 0 && plain >= total * 0.95);
  const count = fromGguf ? (gguf?.total ?? 0) : plain;
  if (count <= 0) return undefined;

  const named = namedSize(id);
  if (named) return count >= named * 0.7 && count <= named * 2 ? count : undefined;
  // Without a size in the name, a tiny compressed copy is more likely a helper file than the model.
  const isCopy = tags.some((tag) => tag.startsWith("base_model:"));
  return fromGguf && isCopy && count < 1e9 ? undefined : count;
}

const PER_RUN = 200;
const AT_ONCE = 5;

async function loadModel(id: string): Promise<unknown> {
  return getJson(`https://huggingface.co/api/models/${id}?${SIZE_FIELDS}`, huggingfaceHeaders());
}

/**
 * Looks up the size of stored models that were never checked, most popular first and a batch per run.
 * `params` becomes null when there is no usable size, so each model is asked for once.
 */
export async function fillSizes(load = loadModel): Promise<{ checked: number; sized: number }> {
  const models = await Item.find({ type: "model", source: "huggingface", status: "active", params: { $exists: false } })
    .sort({ "trend.score": -1, _id: -1 }).limit(PER_RUN).select("sourceId").lean();
  const counts = { checked: 0, sized: 0 };
  for (let i = 0; i < models.length; i += AT_ONCE) {
    await Promise.all(models.slice(i, i + AT_ONCE).map(async ({ _id, sourceId }) => {
      let params: number | null = null;
      try {
        params = parameterCount(sizeSchema.parse(await load(sourceId))) ?? null;
      } catch (error) {
        // Removed, renamed or closed models have no size. Any other problem ends this run's lookups.
        const gone = error instanceof HttpError && [401, 403, 404, 410, 451].includes(error.status);
        if (!gone && !(error instanceof z.ZodError)) throw error;
      }
      await Item.updateOne({ _id }, { $set: { params } });
      counts.checked++;
      if (params) counts.sized++;
    }));
  }
  return counts;
}
