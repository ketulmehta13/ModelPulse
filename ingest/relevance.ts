import { fetchOnce, HttpError, withRetry } from "../lib/http";
import { readmeText } from "./source-text";

const AI = /\b(ai|a\.i\.|llms?|gpt|chatgpt|claude|codex|gemini|deepseek|qwen|mcp|rag|genai|agentic|(ai|coding|autonomous|computer-use|desktop) agents?|agent skills?|agents|(language|diffusion|foundation|ml) models?|machine[- ]?learning|deep[- ]?learning|neural|inference|chatbots?|text[- ]to[- ](speech|image|video|music)|speech[- ](to[- ]text|synthesis|recognition)|tts|asr|voice[- ]cloning|multi-?modal|computer vision|pytorch|tensorflow|mllms?|vlms?|gguf|mlx|ollama|llama\.?cpp|vllm|unsloth|localai|embeddings?|prompts?)\b/i;
const DEV_TOOLS = /\b(sdk|compilers?|programming language|developer[- ]tools?|devtools|framework|code editor|debugg(er|ing)|linter|docker|kubernetes|containers?|decompil\w*|reverse[- ]engineer\w*|code (search|review|graph|generation|migration)|headless browser|vector database)\b/i;
/** In a README these count. Shorter names appear in too many unrelated ones. */
const AI_IN_README = /\b(ai|llms?|agents?|coding agents?|mcp|claude|chatgpt|gpt|(language|multi-?modal|vision) models?|[mv]llms?|vlms?|multi-?modal|tts|machine learning|neural network)\b/gi;
/** A link to one model. Model makers put it at the top, often with few words around it. */
const MODEL_LINK = /https:\/\/huggingface\.co\/(?!spaces\/|datasets\/|papers\/|docs\/|blog\/|collections\/)[\w.-]+\/[\w.-]+/i;
const MODEL_LINK_START = 3_000;
const README_START = 1_500;
const README_MENTIONS = 4;
const AT_ONCE = 8;

export interface Candidate {
  full_name: string;
  name: string;
  description: string | null;
  topics?: string[];
  /** Made long ago, so it only belongs here when it is about AI. A new developer tool is news, an old one is not. */
  old?: boolean;
}

export const readsAsRelevant = ({ name, description, topics = [], old }: Candidate) => {
  const matches = (text: string) => AI.test(text) || (!old && DEV_TOOLS.test(text));
  // One topic is not enough: "claude-code" is also put on apps that were only written with its help.
  return matches(`${name.replaceAll(/[-_]/g, " ")} · ${description ?? ""}`)
    || topics.filter((topic) => matches(topic.replaceAll("-", " "))).length > 1;
};

/** Whether the start of a README links to a model or keeps coming back to AI. One mention is not enough: many unrelated projects have it. */
export const readmeIsAboutAi = (markdown: string) =>
  MODEL_LINK.test(markdown.slice(0, MODEL_LINK_START))
  || (readmeText(markdown).slice(0, README_START).match(AI_IN_README) ?? []).length >= README_MENTIONS;

/** A README as it was written. Empty when there is none. */
export async function rawReadme(name: string): Promise<string> {
  try {
    // This address has no hourly limit, unlike GitHub's API.
    return await (await withRetry(() => fetchOnce(`https://raw.githubusercontent.com/${name}/HEAD/README.md`), { retries: 1 })).text();
  } catch (error) {
    if (!(error instanceof HttpError && error.status === 404)) console.warn(`README of ${name}: ${(error as Error).message}`);
    return "";
  }
}

/** Keeps AI projects and developer tools. Repos that don't say so in their description or topics are judged by their README. */
export async function keepRelevant<T extends Candidate>(repos: T[], getReadme = rawReadme): Promise<T[]> {
  const unclear = repos.filter((repo) => !readsAsRelevant(repo));
  const accepted = new Set(repos.filter(readsAsRelevant));
  for (let i = 0; i < unclear.length; i += AT_ONCE) {
    await Promise.all(unclear.slice(i, i + AT_ONCE).map(async (repo) => {
      if (readmeIsAboutAi(await getReadme(repo.full_name))) accepted.add(repo);
    }));
  }
  return repos.filter((repo) => accepted.has(repo));
}
