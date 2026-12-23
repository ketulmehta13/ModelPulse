import { describe, expect, it } from "vitest";
import { slugFor, slugify, slugWithHash } from "@/lib/slug";
import { timeAgo } from "@/lib/time";
import { isIndexable, isVisible } from "@/lib/visibility";

describe("slugs", () => {
  it("cleans punctuation, accents and case", () => {
    expect(slugify("  Café: Déjà_Vu 2.0! ")).toBe("cafe-deja-vu-2-0");
  });
  it("caps length without a trailing dash", () => {
    const slug = slugify("abcd ".repeat(50));
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug).not.toMatch(/-$/);
  });
  it("keeps a model and a repo with the same owner/name apart", () => {
    const base = { sourceId: "org/Name", title: "Name" };
    expect(slugFor({ ...base, type: "model" })).toBe("org-name");
    expect(slugFor({ ...base, type: "repo" })).toBe("org-name-repo");
  });
  it("still works for a paper title without latin letters", () => {
    expect(slugFor({ type: "paper", sourceId: "2401.12345", title: "模型" })).toBe("2401-12345");
  });
  it("separates colliding ids with a stable hash", () => {
    const a = slugWithHash("a-b-c", "huggingface", "a-b/c");
    expect(a).toBe(slugWithHash("a-b-c", "huggingface", "a-b/c"));
    expect(a).not.toBe(slugWithHash("a-b-c", "huggingface", "a/b-c"));
  });
});

describe("visibility", () => {
  it("indexes only visible items that have a summary", () => {
    expect(isIndexable({ status: "active", ai: { summary: "Text" } })).toBe(true);
    expect(isIndexable({ status: "stale", ai: { summary: "Text" } })).toBe(true);
    expect(isIndexable({ status: "active" })).toBe(false);
    expect(isIndexable({ status: "active", ai: { summary: "  " } })).toBe(false);
    expect(isIndexable({ status: "hidden", ai: { summary: "Text" } })).toBe(false);
    expect(isVisible({ status: "hidden" })).toBe(false);
  });
});

describe("timeAgo", () => {
  it("picks the largest whole unit", () => {
    const now = new Date("2026-01-10T12:00:00Z");
    const ago = (minutes: number) => timeAgo(new Date(now.getTime() - minutes * 60_000), now);
    expect([0, 59, 60, 1439, 1440].map(ago)).toEqual(["just now", "59m ago", "1h ago", "23h ago", "1d ago"]);
  });
});
