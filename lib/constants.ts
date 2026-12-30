export const ITEM_TYPES = ["model", "paper", "repo"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

/** Papers from arXiv and HF Daily Papers share "arxiv", so they merge on arXiv id. */
export const SOURCES = ["huggingface", "arxiv", "github"] as const;
export type Source = (typeof SOURCES)[number];

/** The adapters that write IngestRun records. */
export const ADAPTERS = ["huggingface-models", "huggingface-papers", "arxiv", "github"] as const;
export type AdapterName = (typeof ADAPTERS)[number];

export const ITEM_STATUSES = ["active", "stale", "hidden"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const LEVELS = ["beginner", "intermediate", "advanced"] as const;
export type Level = (typeof LEVELS)[number];

/** The only tags the AI step may choose from. */
export const AI_TAGS = [
  "llm", "vision", "audio", "agents", "rag", "diffusion", "robotics", "open-weights",
  "small-model", "benchmark", "dataset", "tooling", "safety", "multimodal",
] as const;
export type AiTag = (typeof AI_TAGS)[number];

export const DESCRIPTION_MAX = 300;
export const SNAPSHOT_TTL_DAYS = 90;
export const STALE_AFTER_DAYS = 14;
export const DAY_MS = 86_400_000;
/** "Spotted early": listed below this many stars, with at least `now` today. Our record counts repos listed `afterDays` ago or more. */
export const SPOTTED = { below: 2_000, now: 500, times: 2, afterDays: 7 } as const;
