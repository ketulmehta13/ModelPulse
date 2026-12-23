import { afterEach, describe, expect, it, vi } from "vitest";
import { itemJsonLd, itemTitle, pageMetadata } from "@/lib/seo";
import type { StoredItem } from "@/lib/queries";
import { siteUrl } from "@/lib/site";
import { sitemap } from "@/lib/sitemap";

const refreshed = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath: refreshed }));
const { POST } = await import("@/app/api/revalidate/route");

afterEach(() => {
  vi.unstubAllEnvs();
  refreshed.mockClear();
});

const item = {
  type: "model", title: "Router-8B", sourceId: "northlight/Router-8B", slug: "northlight-router-8b", source: "huggingface",
  url: "https://huggingface.co/northlight/Router-8B", orgOrAuthors: ["northlight"], description: "Routes.", aiTags: ["llm"],
  license: "mit", publishedAt: new Date("2026-12-01"),
} as unknown as StoredItem;
const page = { title: "T", description: "word ".repeat(60), path: "/models" };

describe("pageMetadata", () => {
  it("allows indexing only on the production site", () => {
    const robots = (indexable?: boolean) => pageMetadata({ ...page, indexable }).robots;
    for (const [where, index] of [["", false], ["preview", false], ["production", true]] as const) {
      vi.stubEnv("VERCEL_ENV", where);
      expect(robots()).toMatchObject({ index });
      expect(robots(false)).toMatchObject({ index: false, follow: true });
    }
  });
  it("sets a full canonical address and a short description", () => {
    vi.stubEnv("SITE_URL", "https://example.com/");
    const { alternates, description } = pageMetadata(page);
    expect(alternates?.canonical).toBe("https://example.com/models");
    expect(description!.length).toBeLessThanOrEqual(160);
  });
  it("leaves the image out on item pages, so their own share image is used", () => {
    expect(pageMetadata(page).openGraph).toHaveProperty("images");
    const { openGraph, twitter } = pageMetadata({ ...page, type: "article" });
    expect(openGraph).not.toHaveProperty("images");
    expect(twitter).not.toHaveProperty("images");
  });
});

it("falls back to Vercel's production address", () => {
  vi.stubEnv("SITE_URL", "");
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "modelpulse.vercel.app");
  expect(siteUrl("/about")).toBe("https://modelpulse.vercel.app/about");
});

describe("items", () => {
  it("keeps titles of same-named models apart", () => {
    expect(itemTitle(item)).toBe("Router-8B by northlight – Summary & Trend | ModelPulse");
    expect(itemTitle({ ...item, sourceId: "other/Router-8B" })).not.toBe(itemTitle(item));
  });
  it("uses the right type of structured data", () => {
    expect(itemJsonLd(item)).toMatchObject({ "@type": "SoftwareApplication", license: { name: "mit" } });
    expect(itemJsonLd({ ...item, type: "repo" })).toMatchObject({ "@type": "SoftwareSourceCode", codeRepository: item.url });
    expect(itemJsonLd({ ...item, type: "paper", sourceId: "2612.00001" })).toMatchObject({
      "@type": "ScholarlyArticle", identifier: { value: "2612.00001" }, author: [{ "@type": "Person" }],
    });
  });
});

it("writes valid sitemap entries", async () => {
  const text = await sitemap([{ path: "/a?b&c", lastModified: new Date(0) }]).text();
  expect(text).toContain("/a?b&amp;c</loc><lastmod>1970-01-01T00:00:00.000Z</lastmod>");
});

describe("refresh route", () => {
  const call = (authorization?: string) =>
    POST(new Request("http://x/api/revalidate", { method: "POST", headers: authorization ? { authorization } : {} })).status;
  it("needs the secret, and is closed when none is set", () => {
    vi.stubEnv("REVALIDATE_SECRET", "");
    expect([call(), call("Bearer "), call("Bearer undefined")]).toEqual([401, 401, 401]);
    vi.stubEnv("REVALIDATE_SECRET", "right");
    expect([call(), call("Bearer wrong")]).toEqual([401, 401]);
    expect(refreshed).not.toHaveBeenCalled();
    expect(call("Bearer right")).toBe(200);
    expect(refreshed).toHaveBeenCalledWith("/", "layout");
  });
});
