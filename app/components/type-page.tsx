import type { Metadata } from "next";
import type { ItemType } from "@/lib/constants";
import { listPage } from "@/lib/cached";
import { TYPE_INFO } from "@/lib/display";
import { TYPE_EXPLAINED } from "@/lib/explain";
import { first, parseFilters, type SearchParams } from "@/lib/filters";
import { breadcrumbs, pageMetadata } from "@/lib/seo";
import { pageTitle } from "../ui";
import { GuideLink } from "./guide-link";
import { ItemList } from "./item-list";
import { JsonLd } from "./json-ld";
import { SortLinks } from "./sort-links";

const INTRO: Record<ItemType, string> = {
  model: "New and trending AI models from Hugging Face, ranked by how fast they are gaining likes.",
  paper: "New and trending AI research papers from arXiv, ranked by how fast they are gaining upvotes.",
  repo: "New open-source AI projects on GitHub, ranked by how fast they are gaining stars.",
};

type Props = { searchParams: Promise<SearchParams> };

export async function typeMetadata(type: ItemType, searchParams: Props["searchParams"]): Promise<Metadata> {
  const { plural, path } = TYPE_INFO[type];
  const params = await searchParams;
  return pageMetadata({
    title: `Trending AI ${plural} | ModelPulse`,
    description: INTRO[type],
    path,
    // Later pages and other orders of the list are for browsing, not for search results.
    indexable: !first(params.cursor) && !parseFilters(params).sort && !parseFilters(params).code,
  });
}

/** The shared page behind /models, /papers and /repos. */
export async function TypePage({ type, searchParams }: { type: ItemType } & Props) {
  const params = await searchParams;
  const cursor = first(params.cursor);
  const { sort, code } = parseFilters(params);
  const filters = { type, sort, ...(type === "paper" && { code }) };
  const page = await listPage(filters, cursor);
  const { plural, path } = TYPE_INFO[type];
  return (
    <div className="py-8 sm:py-10">
      <JsonLd data={breadcrumbs([plural, path])} />
      <h1 className={pageTitle}>{plural}</h1>
      <p className="mt-2 text-muted-foreground">{INTRO[type]}</p>
      <p className="mt-2 mb-3 max-w-3xl text-sm text-muted-foreground">{TYPE_EXPLAINED[type].what} <GuideLink /></p>
      <SortLinks path={path} newest={Boolean(sort)} withCode={type === "paper" ? Boolean(code) : undefined} />
      {page.items.length === 0 && <p className="text-muted-foreground">{filters.code ? "No papers with code yet." : "Nothing here yet."} Check back after the next update.</p>}
      <ItemList key={`${sort}${filters.code}${cursor}`} firstPage={page} filters={filters} path={path} />
    </div>
  );
}
