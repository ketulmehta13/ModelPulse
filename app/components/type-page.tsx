import type { Metadata } from "next";
import type { ItemType } from "@/lib/constants";
import { TYPE_INFO } from "@/lib/display";
import { first, type SearchParams } from "@/lib/filters";
import { listItems } from "@/lib/queries";
import { pageTitle } from "../ui";
import { ItemList } from "./item-list";

const INTRO: Record<ItemType, string> = {
  model: "New and trending AI models from Hugging Face, ranked by how fast they are gaining likes.",
  paper: "New and trending AI research papers from arXiv, ranked by how fast they are gaining upvotes.",
  repo: "New open-source AI projects on GitHub, ranked by how fast they are gaining stars.",
};

export function typeMetadata(type: ItemType): Metadata {
  return { title: `Trending AI ${TYPE_INFO[type].plural.toLowerCase()}`, description: INTRO[type] };
}

/** The shared page behind /models, /papers and /repos. */
export async function TypePage({ type, searchParams }: { type: ItemType; searchParams: Promise<SearchParams> }) {
  const cursor = first((await searchParams).cursor);
  const page = await listItems({ type }, cursor);
  const { plural, path } = TYPE_INFO[type];
  return (
    <div className="py-8 sm:py-10">
      <h1 className={pageTitle}>{plural}</h1>
      <p className="mt-2 mb-6 text-muted-foreground">{INTRO[type]}</p>
      {page.items.length === 0 && <p className="text-muted-foreground">Nothing here yet. Check back after the next update.</p>}
      <ItemList key={cursor} firstPage={page} filters={{ type }} path={path} />
    </div>
  );
}
