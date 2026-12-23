import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AI_TAGS, type AiTag } from "@/lib/constants";
import { tagLabel, tagPath } from "@/lib/display";
import { first, type SearchParams } from "@/lib/filters";
import { getTagCounts, listItems } from "@/lib/queries";
import { breadcrumbs, pageMetadata } from "@/lib/seo";
import { ItemList } from "@/app/components/item-list";
import { JsonLd } from "@/app/components/json-ld";
import { pageTitle } from "@/app/ui";

type Props = { params: Promise<{ tag: string }>; searchParams: Promise<SearchParams> };

const findTag = async (params: Props["params"]): Promise<AiTag | undefined> => {
  const { tag } = await params;
  return AI_TAGS.find((known) => known === tag);
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const tag = await findTag(params);
  if (!tag) return {};
  const used = (await getTagCounts()).some((entry) => entry.tag === tag);
  return pageMetadata({
    title: `${tagLabel(tag)}: Trending AI Models, Papers & Repos | ModelPulse`,
    description: `New and trending AI models, papers and open-source repos tagged ${tagLabel(tag)}, ranked by recent growth.`,
    path: tagPath(tag),
    indexable: used && !first((await searchParams).cursor),
  });
}

export default async function TagPage({ params, searchParams }: Props) {
  const tag = await findTag(params);
  if (!tag) notFound();
  const cursor = first((await searchParams).cursor);
  const page = await listItems({ tag }, cursor);
  return (
    <div className="py-8 sm:py-10">
      <JsonLd data={breadcrumbs([tagLabel(tag), tagPath(tag)])} />
      <h1 className={pageTitle}>{tagLabel(tag)}</h1>
      <p className="mt-2 mb-6 text-muted-foreground">Models, papers and repos with this tag, ranked by recent growth.</p>
      {page.items.length === 0 && <p className="text-muted-foreground">Nothing has this tag yet.</p>}
      <ItemList key={cursor} firstPage={page} filters={{ tag }} path={tagPath(tag)} />
    </div>
  );
}
