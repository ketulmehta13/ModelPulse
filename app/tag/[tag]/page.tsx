import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cachedTagCounts, listPage } from "@/lib/cached";
import { AI_TAGS, type AiTag } from "@/lib/constants";
import { tagLabel, tagPath } from "@/lib/display";
import { TAG_EXPLAINED } from "@/lib/explain";
import { first, parseFilters, type SearchParams } from "@/lib/filters";
import { breadcrumbs, pageMetadata } from "@/lib/seo";
import { GuideLink } from "@/app/components/guide-link";
import { ItemList } from "@/app/components/item-list";
import { JsonLd } from "@/app/components/json-ld";
import { SortLinks } from "@/app/components/sort-links";
import { FollowButton } from "@/app/components/your-topics";
import { pageTitle } from "@/app/ui";

type Props = { params: Promise<{ tag: string }>; searchParams: Promise<SearchParams> };

const findTag = async (params: Props["params"]): Promise<AiTag | undefined> => {
  const { tag } = await params;
  return AI_TAGS.find((known) => known === tag);
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const tag = await findTag(params);
  if (!tag) return {};
  const query = await searchParams;
  const used = (await cachedTagCounts()).some((entry) => entry.tag === tag);
  return pageMetadata({
    title: `${tagLabel(tag)}: Trending AI Models, Papers & Repos | ModelPulse`,
    description: `${TAG_EXPLAINED[tag]} See the models, papers and repos trending now.`,
    path: tagPath(tag),
    indexable: used && !first(query.cursor) && !parseFilters(query).sort,
  });
}

export default async function TagPage({ params, searchParams }: Props) {
  const tag = await findTag(params);
  if (!tag) notFound();
  const query = await searchParams;
  const cursor = first(query.cursor);
  const filters = { tag, sort: parseFilters(query).sort };
  const page = await listPage(filters, cursor);
  return (
    <div className="py-8 sm:py-10">
      <JsonLd data={breadcrumbs([tagLabel(tag), tagPath(tag)])} />
      <div className="flex items-start justify-between gap-4">
        <h1 className={`${pageTitle} min-w-0`}>{tagLabel(tag)}</h1>
        <FollowButton topic={tag} />
      </div>
      <p className="mt-2 max-w-3xl">{TAG_EXPLAINED[tag]}</p>
      <p className="mt-2 mb-3 text-sm text-muted-foreground">Models, papers and repos with this tag, ranked by recent growth. <GuideLink /></p>
      <SortLinks path={tagPath(tag)} newest={Boolean(filters.sort)} />
      {page.items.length === 0 && <p className="text-muted-foreground">Nothing has this tag yet.</p>}
      <ItemList key={`${filters.sort}${cursor}`} firstPage={page} filters={filters} path={tagPath(tag)} />
    </div>
  );
}
