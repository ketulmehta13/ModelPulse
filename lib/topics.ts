import type { AiTag, ItemType } from "./constants";

const MAX_TOPICS = 5;

/** Hugging Face tasks that map cleanly to a tag. */
const TASKS: [RegExp, AiTag[]][] = [
  [/^text-generation$/, ["llm"]],
  [/^(image-text-to-text|any-to-any|video-text-to-text|visual-question-answering)$/, ["multimodal", "vision"]],
  [/^(text-to-image|image-to-image)$/, ["vision", "diffusion"]],
  [/image|video|object-detection|depth|mask|3d/, ["vision"]],
  [/audio|speech/, ["audio"]],
  [/^robotics$/, ["robotics"]],
];

/** Checked against title, description and source tags. Most specific first. */
const KEYWORDS: [RegExp, AiTag][] = [
  [/\brag\b|retrieval[- ]augmented/i, "rag"],
  [/\bai[- ]agents?\b|\bagentic\b|\bmulti-agent\b|\bagents\b/i, "agents"],
  [/\bdiffusion\b/i, "diffusion"],
  [/\brobot(s|ic|ics)?\b|cs\.RO/i, "robotics"],
  [/\b(speech|audio|voice|music|tts|asr)\b/i, "audio"],
  [/\bmulti-?modal\b|\bvision-language\b|\bvlms?\b/i, "multimodal"],
  [/\bjailbreak|\bred[- ]team|\b(ai|llm|model) safety\b|\bguardrails?\b/i, "safety"],
  [/\bsmall (language )?models?\b|\bslms?\b|\bon-device\b/i, "small-model"],
  [/\bllms?\b|\blanguage models?\b/i, "llm"],
  [/\bcs\.CV\b|\b(images?|videos?|visual)\b/i, "vision"],
];

/** Common words in abstracts, so these count only in the title. */
const TITLE_KEYWORDS: [RegExp, AiTag][] = [
  [/\bbench(mark(s|ing)?)?\b|bench\b/i, "benchmark"],
  [/\bdatasets?\b/i, "dataset"],
];

/** Tasks whose models make or write down pictures, video or sound. They are not language models, whatever their README talks about. */
const NOT_LANGUAGE = /^(text-to-(image|video|3d|speech|audio)|image-to-(image|video|3d)|video-to-video|automatic-speech-recognition|audio-to-audio)$/;
/** Above this, a model needs more than ordinary hardware, also when it is compressed. */
const SMALL_MAX = 15e9;
const SMALL = /\b(small|smaller|tiny|compact|lightweight|mini) (\w+[- ]){0,3}(models?|LLMs?|networks?)\b|\bon-device\b|\b(smart)?phones?\b|\blaptops?\b|\bconsumer (hardware|GPUs?|graphics)\b|\bsingle (consumer )?(GPU|graphics card|CPU)\b|\b0?\.\d+B\b|\b[1-9]B\b|\b\d+(\.\d+)?M parameters?\b/i;
const RELEASED = /\bopen[- ]weights?\b|\b(weights|checkpoints?|models?) (is|are|will be|have been|has been) (\w+ )?(released|available|open|open-sourced|public)|\b(release|releasing|open-source|publish) (\w+ ){0,4}(weights|checkpoints?|models?)\b|\bopen-source \w* ?(\w+ )?(models?|LLMs?|agent model)\b/i;
const makes = (what: string) => new RegExp(`\\b(introduc|present|propos|build|built|construct|creat|curat|releas|develop|collect|assembl|contribut|is an? (new |large |open )*)\\w*[^.]{0,90}${what}`, "i");
const MAKES_BENCHMARK = makes("(benchmark|test suite|testing suite|evaluation (suite|tool|set))");
const MAKES_DATASET = makes("(dataset|corpus|collection of)");

/** Removes topics that can't be right and adds the certain ones. Giving it its own answer changes nothing. */
export function checkedTopics(topics: AiTag[], item: {
  type: ItemType; title: string; sourceId: string; text: string; pipelineTag?: string | null; params?: number | null;
}): AiTag[] {
  const { type, title, text, params, pipelineTag } = item;
  const named = [...title.matchAll(/(?<![\da-z.])(\d+(?:\.\d+)?)B(?![a-z])/gi)].map(([, size]) => Number(size) * 1e9);
  const size = named.length ? Math.max(...named) : (params ?? undefined);
  const wrong: Partial<Record<AiTag, boolean>> = {
    // Everything on Hugging Face can be downloaded. For other types it must say so. Repos hold code, not models.
    "open-weights": type === "repo" || (type === "paper" && !RELEASED.test(text)),
    "small-model": type === "model" ? size !== undefined && size > SMALL_MAX : !SMALL.test(`${title} ${text}`),
    // A model can be tested by a benchmark, but isn't one.
    benchmark: type === "model" || (!/bench/i.test(title) && !MAKES_BENCHMARK.test(text)),
    dataset: type === "model" || (!/dataset/i.test(title) && !MAKES_DATASET.test(text)),
    llm: type === "model" && NOT_LANGUAGE.test(pipelineTag ?? ""),
  };
  const right = topics.filter((topic) => !wrong[topic]);
  return type === "model" && !right.includes("open-weights") ? [...right, "open-weights"] : right;
}

/** First guess at an item's tags from what its source says. The AI step replaces it. */
export function topicsFor(item: {
  type: ItemType; title: string; description: string; tags: string[]; license?: string; pipelineTag?: string;
}): AiTag[] {
  const text = [item.title, item.description, ...item.tags].join(" · ");
  const found: AiTag[] = [];
  // A stated license is the clearest sign that the weights may be reused.
  if (item.type === "model" && item.license && item.license !== "other") found.push("open-weights");
  const task = item.pipelineTag && TASKS.find(([pattern]) => pattern.test(item.pipelineTag!));
  if (task) found.push(...task[1]);
  for (const [pattern, tag] of TITLE_KEYWORDS) if (pattern.test(item.title)) found.push(tag);
  for (const [pattern, tag] of KEYWORDS) if (pattern.test(text)) found.push(tag);
  if (item.type === "repo" && /\b(framework|sdk|cli|toolkit|library|mcp|developer-tools)\b/i.test(text)) found.push("tooling");
  return [...new Set(found)].slice(0, MAX_TOPICS);
}
