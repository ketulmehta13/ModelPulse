import type { Metadata } from "next";
import { excerpt } from "../ingest/text";
import { codeUrl, formatOwners, itemPath, tagLabel, TYPE_INFO } from "./display";
import { frameworkPath, type Framework } from "./frameworks";
import type { CardData, StoredItem } from "./queries";
import { FEEDS, feedPath } from "./feed";
import { isLive, siteUrl } from "./site";
import { weekPath } from "./week";

export const SITE_NAME = "ModelPulse";
const DESCRIPTION_LENGTH = 160;

/** Title, description, canonical address, index rule and share tags. */
export function pageMetadata(
  { title, description, path, indexable = true, type = "website", image = "/opengraph-image" }:
  { title: string; description: string; path: string; indexable?: boolean; type?: "website" | "article"; image?: string },
): Metadata {
  const url = siteUrl(path);
  const text = excerpt(description, DESCRIPTION_LENGTH);
  // Item pages have an opengraph-image file of their own. It applies only if there is no `images` key at all.
  const share = type === "article" ? {} : { images: [{ url: siteUrl(image), width: 1200, height: 630 }] };
  return {
    title: { absolute: title },
    description: text,
    alternates: { canonical: url, types: { "application/rss+xml": FEEDS.map(({ file, title: name }) => ({ url: siteUrl(feedPath(file)), title: `${SITE_NAME}: ${name}` })) } },
    robots: { index: isLive() && indexable, follow: true },
    openGraph: { title, description: text, url, siteName: SITE_NAME, type, locale: "en_US", ...share },
    twitter: { card: "summary_large_image", title, description: text, ...share },
  };
}

/** Model and repo names repeat between owners, so the owner keeps titles unique. */
export function itemTitle({ type, title, sourceId }: Pick<StoredItem, "type" | "title" | "sourceId">): string {
  const owner = type !== "paper" && sourceId.includes("/") ? ` by ${sourceId.split("/")[0]}` : "";
  return `${title}${owner} – Summary & Trend | ${SITE_NAME}`;
}

export function breadcrumbs(...steps: [name: string, path: string][]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [["Home", "/"] as const, ...steps].map(([name, path], index) => ({
      "@type": "ListItem", position: index + 1, name, item: siteUrl(path),
    })),
  };
}

export const website = () => ({
  "@type": "WebSite",
  name: SITE_NAME,
  url: siteUrl("/"),
  potentialAction: {
    "@type": "SearchAction",
    target: { "@type": "EntryPoint", urlTemplate: siteUrl("/trending?q={search_term_string}") },
    "query-input": "required name=search_term_string",
  },
});

/** Structured data for an item. States only what its source told us. */
export function itemJsonLd(item: StoredItem) {
  const { type, title, url, orgOrAuthors, sourceId, license, publishedAt } = item;
  const common = {
    name: title,
    description: item.ai?.summary ?? item.description,
    url: siteUrl(itemPath(item)),
    sameAs: url,
    datePublished: publishedAt.toISOString(),
    keywords: item.aiTags.map(tagLabel).join(", ") || undefined,
    license: license && license !== "other" ? { "@type": "CreativeWork", name: license } : undefined,
  };
  switch (type) {
    case "paper":
      return {
        ...common,
        "@type": "ScholarlyArticle",
        headline: excerpt(title, 110),
        author: orgOrAuthors.map((name) => ({ "@type": "Person", name })),
        identifier: { "@type": "PropertyValue", propertyID: "arXiv", value: sourceId },
      };
    case "repo":
      return { ...common, "@type": "SoftwareSourceCode", codeRepository: url, author: orgOrAuthors.map((name) => ({ "@type": "Organization", name })) };
    case "model":
      return {
        ...common,
        "@type": "SoftwareApplication",
        applicationCategory: "Artificial intelligence model",
        author: orgOrAuthors.map((name) => ({ "@type": "Organization", name })),
      };
  }
}

/** A page that is mainly a list of links to other pages here. */
export const listJsonLd = (name: string, path: string, entries: { name: string; path: string }[]) => ({
  "@type": "CollectionPage",
  name,
  url: siteUrl(path),
  mainEntity: {
    "@type": "ItemList",
    itemListElement: entries.map((entry, index) => ({
      "@type": "ListItem", position: index + 1, name: entry.name, url: siteUrl(entry.path),
    })),
  },
});

/** Questions the page answers, word for word. */
export const questionsJsonLd = (questions: [question: string, answer: string][]) => ({
  "@type": "FAQPage",
  mainEntity: questions.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
});

export const digestJsonLd = (week: string, dates: string, entries: Pick<CardData, "type" | "slug" | "title">[]) =>
  listJsonLd(`Weekly AI digest, ${dates}`, weekPath(week), entries.map((entry) => ({ name: entry.title, path: itemPath(entry) })));

export const frameworkJsonLd = ({ id, name, repo }: Framework, description: string) => ({
  "@type": "SoftwareSourceCode", name, description, url: siteUrl(frameworkPath(id)), codeRepository: codeUrl(repo), sameAs: codeUrl(repo),
});

export const itemDescription = (item: StoredItem) =>
  item.ai?.summary ?? (item.description || `${TYPE_INFO[item.type].label} by ${formatOwners(item.orgOrAuthors)}`);
