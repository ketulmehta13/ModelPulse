import type { AdapterName, ItemType, Source } from "../lib/constants";

export type Metric = "likes" | "downloads" | "stars" | "upvotes";

/** The one shape every source is turned into before saving. */
export interface NormalizedItem {
  type: ItemType;
  source: Source;
  sourceId: string;
  title: string;
  url: string;
  orgOrAuthors: string[];
  /** Excerpt, at most 300 characters. */
  description: string;
  /** Full abstract, papers only. */
  abstract?: string;
  tags: string[];
  license?: string;
  /** Repos only: the main programming language, in lower case. */
  stack?: string;
  /** Repos only: ids from lib/frameworks.ts that it names. */
  frameworks?: string[];
  pipelineTag?: string;
  /** Models only: the number of parameters, when it is known. */
  params?: number;
  /** Only the metrics this source knows about. */
  metrics: Partial<Record<Metric, number>>;
  arxivIds: string[];
  /** Papers only: "owner/name" of the code on GitHub. */
  githubRepo?: string;
  publishedAt: Date;
}

export interface Adapter {
  name: AdapterName;
  source: Source;
  /** Calls the API and returns its items untouched. */
  collect(): Promise<unknown[]>;
  /** Fetches specific items, so linked papers and repos exist even when they are not trending. */
  collectByIds?(ids: string[]): Promise<unknown[]>;
  /** Throws if the item is malformed; returns null if it is valid but not worth keeping. */
  normalize(raw: unknown): NormalizedItem | null;
}
