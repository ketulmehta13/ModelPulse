import { afterEach, describe, expect, it, vi } from "vitest";
import { arxiv, parseFeed } from "@/ingest/adapters/arxiv";
import { github, popularSearches, trendingNames } from "@/ingest/adapters/github";
import { readsAsRelevant } from "@/ingest/relevance";
import { huggingfaceModels } from "@/ingest/adapters/huggingface-models";
import { huggingfacePapers } from "@/ingest/adapters/huggingface-papers";
import { dedupe } from "@/ingest/dedupe";
import { keepRelevant, readmeIsAboutAi } from "@/ingest/relevance";
import { FRAMEWORK_GROUPS, FRAMEWORKS, frameworkNamed, frameworksIn, frameworksStarting } from "@/lib/frameworks";
import { fetchOnce, HttpError, withRetry } from "@/lib/http";
import { excerpt, findArxivIds } from "@/ingest/text";
import { labelled, unlabelled } from "./fixtures/hf-models";
import { repo } from "./fixtures/github";
import { arxivFeed, dailyPaper } from "./fixtures/papers";

const { normalize } = huggingfaceModels;

describe("Hugging Face models", () => {
  it("turns an API item into the shared shape", () => {
    expect(normalize(labelled)).toEqual({
      type: "model",
      source: "huggingface",
      sourceId: "meta-models/Muse-Glimmer-1.5-30B",
      title: "Muse-Glimmer-1.5-30B",
      url: "https://huggingface.co/meta-models/Muse-Glimmer-1.5-30B",
      orgOrAuthors: ["meta-models"],
      description: "Image text to text model by meta-models, released under the apache-2.0 license.",
      tags: ["transformers", "safetensors", "image-text-to-text"],
      license: "apache-2.0",
      pipelineTag: "image-text-to-text",
      metrics: { likes: 1559, downloads: 36579 },
      arxivIds: ["2504.13181", "2609.19969"],
      publishedAt: new Date("2026-12-10T21:32:05.000Z"),
    });
  });
  it("skips unlabelled uploads nobody has liked, and keeps liked ones", () => {
    expect(normalize(unlabelled)).toBeNull();
    expect(normalize({ ...unlabelled, likes: 1 })).not.toBeNull();
    expect(normalize({ ...unlabelled, pipeline_tag: "text-generation", tags: ["license:mit"] })).not.toBeNull();
  });
  it("accepts old ids without an owner", () => {
    expect(normalize({ ...labelled, id: "gpt2", author: undefined })).toMatchObject({ title: "gpt2", orgOrAuthors: [] });
  });
  it.each([
    ["missing id", { ...labelled, id: undefined }],
    ["unsafe id", { ...labelled, id: "a/b?x=<script>" }],
    ["text likes", { ...labelled, likes: "many" }],
    ["bad date", { ...labelled, createdAt: "yesterday" }],
    ["private model", { ...labelled, private: true }],
    ["not an object", null],
  ])("rejects %s", (_, raw) => {
    expect(() => normalize(raw)).toThrow();
  });
});

describe("papers", () => {
  it("reads an arXiv entry: no version, clean text, https link", () => {
    expect(arxiv.normalize(parseFeed(arxivFeed)[0])).toEqual({
      type: "paper",
      source: "arxiv",
      sourceId: "2612.37754",
      title: "Unified World Modeling & Video",
      url: "https://arxiv.org/abs/2612.37754",
      orgOrAuthors: ["Kyungwon Cho", "Byungjun Kim"],
      description: "In an egocentric video, x < y.",
      abstract: "In an egocentric video, x < y.",
      tags: ["cs.CV", "cs.AI"],
      metrics: {},
      arxivIds: [],
      publishedAt: new Date("2026-12-22T18:59:59Z"),
    });
  });
  it("handles a single author and a numeric title", () => {
    expect(arxiv.normalize(parseFeed(arxivFeed)[1])).toMatchObject({ title: "1984", orgOrAuthors: ["Solo Author"] });
  });
  it("reads a feed without entries", () => {
    expect(parseFeed("<feed><title>arXiv Query</title></feed>")).toEqual([]);
  });
  it("reads a Daily Papers entry under the same id", () => {
    expect(huggingfacePapers.normalize(dailyPaper)).toMatchObject({
      source: "arxiv", sourceId: "2612.37754", metrics: { upvotes: 7 }, orgOrAuthors: ["Kyungwon Cho"], githubRepo: "xpchu/UniHDR",
    });
  });
  it("rejects malformed papers", () => {
    expect(() => arxiv.normalize({ id: "http://arxiv.org/api/errors" })).toThrow();
    expect(() => huggingfacePapers.normalize({ paper: { ...dailyPaper.paper, upvotes: null } })).toThrow();
  });
});

describe("GitHub repos", () => {
  it("turns a search result into the shared shape", () => {
    expect(github.normalize(repo)).toEqual({
      type: "repo", source: "github", sourceId: "xpchu/UniHDR", title: "UniHDR",
      url: "https://github.com/xpchu/UniHDR", orgOrAuthors: ["xpchu"],
      description: "Unified HDR video generation.", tags: ["diffusion"], license: "apache-2.0",
      stack: "python", frameworks: [],
      metrics: { stars: 153 }, arxivIds: ["2611.40149"], publishedAt: new Date("2026-12-01T00:00:00Z"),
    });
  });
  it("notes the frameworks a repo names, but not a framework's own repo", () => {
    expect(github.normalize({ ...repo, language: null, topics: ["ollama"], description: "Chat over your files with LangChain" })).toMatchObject({
      stack: undefined, frameworks: ["langchain", "ollama"],
    });
    const naming = (sourceId: string, description: string, tags: string[] = []) => frameworksIn({ sourceId, title: "x", description, tags });
    expect(naming("langchain-ai/langchain", "LangChain, the agent engineering platform", ["langchain"])).toEqual([]);
    // Ordinary words and ideas that share a name don't count.
    expect(naming("a/b", "Find a needle in a haystack with an agent framework, a mastra and mlx-like transformers")).toEqual([]);
  });
  it("skips forks, archived repos and barely used ones", () => {
    for (const change of [{ fork: true }, { archived: true }, { stargazers_count: 9 }]) {
      expect(github.normalize({ ...repo, ...change })).toBeNull();
    }
  });
  it("copes with missing details", () => {
    expect(github.normalize({ ...repo, description: null, homepage: null, license: null })).toMatchObject({
      description: "", license: undefined, arxivIds: [],
    });
    expect(github.normalize({ ...repo, license: { spdx_id: "NOASSERTION" } })?.license).toBe("other");
  });
  it("rejects malformed and private repos", () => {
    expect(() => github.normalize({ ...repo, full_name: "no-owner" })).toThrow();
    expect(() => github.normalize({ ...repo, private: true })).toThrow();
  });
  it("also finds popular repos that are months old, and what is trending today", { timeout: 30_000 }, async () => {
    vi.useFakeTimers({ now: new Date("2027-01-01T12:00:00Z"), toFake: ["Date"] });
    vi.stubEnv("MONGODB_URI", "mongodb://127.0.0.1/none");
    const asked: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url === "https://github.com/trending/python") return new Response('<h2 class="h3">\n <a data-x="1" href="/tiny/talker" class="Link">tiny / talker</a></h2><h2><a href="/some/game">x</a></h2><h2><a href="/Maker/Obscura">x</a></h2>');
      if (url.startsWith("https://github.com/trending")) return new Response("<p>Nothing</p>");
      if (url.endsWith("/repos/tiny/talker")) return Response.json({ ...repo, full_name: "tiny/talker", name: "talker", description: "Text to speech", stargazers_count: 900, created_at: "2025-02-01T00:00:00Z" });
      if (url.endsWith("/repos/some/game")) return Response.json({ ...repo, full_name: "some/game", name: "game", topics: [], description: "A racing game" });
      const q = new URL(url).searchParams.get("q");
      if (!q) return new Response("", { status: 404 });
      asked.push(q);
      const old = { ...repo, full_name: "maker/obscura", name: "obscura", description: "The headless browser for AI agents", stargazers_count: 47_416, created_at: "2026-04-13T00:00:00Z" };
      return Response.json({ items: q.startsWith('language:"Rust" created:2026-01-01..') ? [old] : [] });
    }));
    const found = (await github.collect()).map((raw) => github.normalize(raw)?.sourceId);
    // Trending adds the small one about AI, not the game, and nothing twice.
    expect(found).toEqual(["maker/obscura", "tiny/talker"]);
    expect(trendingNames('<h2 class="f4">Plain</h2><a href="/a/b">no</a>')).toEqual([]);
    expect(readsAsRelevant({ full_name: "maker/proxy", name: "proxy", description: "A VPN with Docker" })).toBe(true);
    expect(readsAsRelevant({ full_name: "maker/proxy", name: "proxy", description: "A VPN with Docker", old: true })).toBe(false);
    expect(readsAsRelevant({ full_name: "maker/proxy", name: "proxy", description: "A proxy for LLMs", old: true })).toBe(true);
    // No day is asked for twice, and none is left out.
    expect(asked).toEqual(expect.arrayContaining(['language:"Rust" created:>=2026-10-03 stars:>=1000', 'language:"Rust" created:2026-01-01..2026-10-02 stars:>=5000',
      "created:2024-01-02..2025-12-31 stars:>=10000", "topic:ai created:<2024-01-02 stars:>=10000"]));
    // Projects in other languages, or without one.
    expect(popularSearches().filter((q) => q.startsWith('-language:"Python"'))).toHaveLength(2);
    // GitHub refuses longer searches.
    expect(Math.max(...popularSearches().map((q) => q.length))).toBeLessThan(256);
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  it("skips named repos that are gone, and keeps what it has when a limit is reached", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("MONGODB_URI", "mongodb://127.0.0.1/none");
    const answers = (last: () => Response) => vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      url.endsWith("/repos/org/gone") ? new Response("", { status: 404 }) : url.endsWith("/repos/org/last") ? last() : Response.json({ ...repo, full_name: url.split("/repos/")[1] })));
    const names = ["org/a", "org/gone", ...Array.from({ length: 6 }, (_, i) => `org/b${i}`), "org/last"];
    answers(() => Response.json({ ...repo, full_name: "org/last" }));
    expect(await github.collectByIds!(names)).toHaveLength(8);
    answers(() => new Response("", { status: 401 }));
    expect(await github.collectByIds!(names)).toHaveLength(7);
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});

describe("findArxivIds", () => {
  it.each([
    ["https://arxiv.org/abs/2611.40149v2 and arxiv.org/pdf/2611.40149", ["2611.40149"]],
    ["arXiv: 2401.12345", ["2401.12345"]],
    ["Code for 2401.12345.", ["2401.12345"]],
    ["version 2024.12345, build 1.2401.12345, port 8080.1", []],
  ])("%s", (text, expected) => {
    expect(findArxivIds(text)).toEqual(expected);
  });
});

describe("rate limits", () => {
  const answer = (status: number, headers: Record<string, string>) =>
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("", { status, headers }));
  it("waits until GitHub's limit resets", async () => {
    const reset = Math.ceil(Date.now() / 1000) + 20;
    answer(403, { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(reset) });
    const error: HttpError = await fetchOnce("https://api.github.com/x").catch((e) => e);
    expect(error.retryAfterMs).toBeGreaterThan(19_000);
    expect(error.retryAfterMs).toBeLessThan(23_000);
  });
  it("does not retry a plain 403", async () => {
    const task = vi.fn().mockRejectedValue(new HttpError(403, "https://api.github.com/x"));
    await expect(withRetry(task, { baseMs: 1 })).rejects.toThrow();
    expect(task).toHaveBeenCalledTimes(1);
  });
});

describe("dedupe", () => {
  it("merges the same item and keeps different ones", () => {
    const item = normalize(labelled)!;
    const again = { ...item, description: "Other", metrics: { likes: 1600, upvotes: 3 }, arxivIds: ["2601.00001"] };
    const result = dedupe([item, again, { ...item, sourceId: "other/model" }]);
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      description: item.description,
      metrics: { likes: 1600, downloads: 36579, upvotes: 3 },
      arxivIds: ["2504.13181", "2609.19969", "2601.00001"],
    });
  });
});

describe("withRetry", () => {
  const url = "https://example.com/x";
  it("retries three times, then gives up", async () => {
    const task = vi.fn().mockRejectedValue(new HttpError(503, url));
    await expect(withRetry(task, { baseMs: 1 })).rejects.toThrow("HTTP 503 from example.com");
    expect(task).toHaveBeenCalledTimes(4);
  });
  it("recovers after a rate limit", async () => {
    const task = vi.fn().mockRejectedValueOnce(new HttpError(429, url, 1)).mockResolvedValue("ok");
    await expect(withRetry(task, { baseMs: 1 })).resolves.toBe("ok");
  });
  it("does not retry a bad request", async () => {
    const task = vi.fn().mockRejectedValue(new HttpError(401, url));
    await expect(withRetry(task, { baseMs: 1 })).rejects.toThrow();
    expect(task).toHaveBeenCalledTimes(1);
  });
});

describe("excerpt", () => {
  it("cuts long text at a word and stays within the limit", () => {
    const text = excerpt("word ".repeat(200));
    expect(text.length).toBeLessThanOrEqual(300);
    expect(text).toMatch(/word…$/);
  });
});

describe("Daily Papers", () => {
  afterEach(() => vi.unstubAllGlobals());
  const refusing = (daysAgo: number) => {
    const refused = new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10);
    vi.stubEnv("MONGODB_URI", "mongodb://localhost/x");
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      url.includes(refused) ? new Response("{}", { status: 400 }) : Response.json([{ day: 1 }])));
  };
  it("does without the trending papers when that list fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("MONGODB_URI", "mongodb://localhost/x");
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.includes("sort=trending") ? new Response("{}", { status: 400 }) : Response.json([{ day: 1 }]))));
    expect(await huggingfacePapers.collect()).toHaveLength(8);
    vi.unstubAllEnvs();
  });
  it("carries on when today isn't open yet, but reports any other refused day", async () => {
    refusing(0);
    expect(await huggingfacePapers.collect()).toHaveLength(8); // seven days and what is trending
    refusing(3);
    await expect(huggingfacePapers.collect()).rejects.toThrow("400");
    vi.unstubAllEnvs();
  });
});

describe("popular repos without topics", () => {
  const found = (name: string, description: string | null, topics: string[] = []) => ({ full_name: `o/${name}`, name, description, topics });
  const kept = async (repos: ReturnType<typeof found>[], readmes: Record<string, string> = {}) =>
    (await keepRelevant(repos, async (name) => readmes[name] ?? "")).map((repo) => repo.name);

  it("keeps AI projects and developer tools, and drops the rest", async () => {
    expect(await kept([
      found("mcpfs", "MCP Filesystem Tools"),
      found("kiri", "A container runtime with Docker compatibility"),
      found("files", "A fast file explorer for Windows"),
      found("tv", "Apple TV-style home for any TV", ["claude-code", "launcher"]),
      found("image", "Official repository", ["text-to-image", "foundation-models"]),
      found("mail", "Maintained with care, said the captain"),
      found("VoxCPM", "Tokenizer-Free TTS for Multilingual Speech Generation"),
      found("llmfit", "One command to find what runs on your hardware", ["gguf", "llm", "mlx"]),
      found("bypass", "Unlock hidden settings of a graphics card", ["uefi", "nvidia"]),
    ])).toEqual(["mcpfs", "kiri", "image", "VoxCPM", "llmfit"]);
  });
  it("reads the README when the description says too little", async () => {
    const ai = "Point it at an app and AI studies it. A coding agent builds a copy, then the AI checks it. Works with any LLM.";
    expect(await kept([found("craft-anything", "Understand how any software works"), found("empty", null), found("player", "Music player")], {
      "o/craft-anything": ai, "o/empty": "", "o/player": "Plays music. Written with AI help.",
    })).toEqual(["craft-anything"]);
    expect(readmeIsAboutAi("[MiniCPM-o 5.5](https://huggingface.co/openbmb/MiniCPM-o-5_5)")).toBe(true);
    expect(readmeIsAboutAi("[Our blog](https://huggingface.co/blog/music)")).toBe(false);
    expect(readmeIsAboutAi(`${"Plain words about music. ".repeat(80)}${ai}`)).toBe(false);
  });
});

describe("frameworks", () => {
  it("has unique ids and repos, and a group with members for each", () => {
    expect(new Set(FRAMEWORKS.map(({ id }) => id)).size).toBe(FRAMEWORKS.length);
    expect(new Set(FRAMEWORKS.map(({ repo }) => repo.toLowerCase())).size).toBe(FRAMEWORKS.length);
    expect(FRAMEWORK_GROUPS.every(({ id }) => FRAMEWORKS.some(({ group }) => group === id))).toBe(true);
    // Both share one address setting, so a group must never look like a framework.
    expect(FRAMEWORK_GROUPS.some((group) => FRAMEWORKS.some(({ id }) => id === group.id))).toBe(false);
  });
  it("is found by name, however it is typed", () => {
    for (const q of ["langchain", "Lang Chain", "LANGCHAIN"]) expect(frameworkNamed(q)?.id).toBe("langchain");
    expect(frameworkNamed("llama.cpp")?.id).toBe("llama-cpp");
    for (const q of [undefined, "", "!!", "lang", "工具"]) expect(frameworkNamed(q)).toBeUndefined();
    expect(frameworksStarting("lang").map(({ id }) => id)).toEqual(["langchain", "langgraph", "langfuse"]);
    expect(frameworksStarting("!")).toEqual([]);
  });
});
