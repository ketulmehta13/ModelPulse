import { describe, expect, it, vi } from "vitest";
import { huggingfaceModels } from "@/ingest/adapters/huggingface-models";
import { dedupe } from "@/ingest/dedupe";
import { HttpError, withRetry } from "@/ingest/http";
import { excerpt } from "@/ingest/text";
import { labelled, unlabelled } from "./fixtures/hf-models";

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
