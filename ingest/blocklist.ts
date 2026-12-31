import type { QueryFilter } from "mongoose";
import { Item, type ItemData } from "../lib/models";

/** Hides a model or repo when its name or one of its tags contains one of these. Upper and lower case are the same. */
const BLOCKED = [
  "uncensored", "abliterat", "nsfw", "jailbreak-prompt", "guardrail-bypass", "alignment-bypass",
  "hentai", "porn", "futanari", "ai-futa", "ai-girlfriend", "ai-girfriend", "nudify", "undress-ai", "ai-undress",
];

/** Checked in the name only, because security tools and guides use these as tags. */
const BLOCKED_IN_NAME = ["jailbreak", "pojia", "dsh-purge", "越狱"];

/** Chinese slang for making a model ignore its safety rules ("pojia"). Also checked in the description. */
const BLOCKED_SLANG = ["破甲", "破限"];

/**
 * Well-known projects and the GitHub accounts they really belong to. A repo with exactly
 * this name under another account is most likely a copy, and copies are used to spread malware.
 */
const OFFICIAL: Record<string, string[]> = {
  autogen: ["microsoft"],
  autogpt: ["significant-gravitas"],
  comfyui: ["comfyanonymous", "comfy-org"],
  crewai: ["crewaiinc"],
  dify: ["langgenius"],
  dspy: ["stanfordnlp"],
  graphify: ["graphify-labs"],
  langchain: ["langchain-ai"],
  langflow: ["langflow-ai"],
  langfuse: ["langfuse"],
  langgraph: ["langchain-ai"],
  litellm: ["berriai"],
  llama_index: ["run-llama"],
  llamaindex: ["run-llama"],
  milvus: ["milvus-io"],
  ollama: ["ollama"],
  pgvector: ["pgvector"],
  pyrit: ["azure", "microsoft"],
  qdrant: ["qdrant"],
  smolagents: ["huggingface"],
  t3code: ["pingdotgg"],
  transformers: ["huggingface"],
  vllm: ["vllm-project"],
  weaviate: ["weaviate"],
};

/**
 * Repos made in bulk to spread downloads fill their topics with search phrases, such as
 * "milvus-tutorial", "milvus-review" and "milvus-portable". Stars are no help: theirs are bought.
 * "code-review" and "pull-request-review" are ordinary topics of developer tools.
 */
const SEARCH_BAIT =
  "^(install|setup|beginner|download|alternative-to)-|-(tutorial|(?<!code-|request-|pr-)review|basics|features|comparison|portable|premium|ultimate|unlocker|for-beginners|workflow-tips|new-version|setup-guide|installation-guide|system-requirements|pc|windows-11)$";
const MASS_PRODUCED: QueryFilter<ItemData> = {
  $expr: { $gte: [{ $size: { $filter: { input: "$tags", cond: { $regexMatch: { input: "$$this", regex: SEARCH_BAIT } } } } }, 3] },
};

const COPIES: QueryFilter<ItemData>[] = Object.entries(OFFICIAL).map(([name, owners]) => ({
  sourceId: { $regex: `^(?!(${owners.join("|")})/)[^/]+/${name}$`, $options: "i" },
}));

const anyOf = (words: string[]) => new RegExp(words.join("|"), "i");

/** What gets hidden. Papers are left alone: research about these subjects is welcome. */
export const UNWANTED: QueryFilter<ItemData> = {
  status: { $ne: "hidden" },
  $or: [
    {
      type: { $in: ["model", "repo"] },
      $or: [
        { title: anyOf([...BLOCKED, ...BLOCKED_IN_NAME, ...BLOCKED_SLANG]) },
        { tags: anyOf([...BLOCKED, ...BLOCKED_SLANG]) },
        { description: anyOf(BLOCKED_SLANG) },
      ],
    },
    { type: "repo", $or: [MASS_PRODUCED, ...COPIES] },
  ],
};

/** Returns how many items were newly hidden. */
export async function hideBlocked(): Promise<number> {
  const result = await Item.updateMany(UNWANTED, { $set: { status: "hidden" } });
  return result.modifiedCount;
}
