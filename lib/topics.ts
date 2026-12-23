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
