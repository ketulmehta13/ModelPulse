import type { Metadata } from "next";
import Link from "next/link";
import type { ItemType } from "@/lib/constants";
import { cachedFrameworkCard, listPage } from "@/lib/cached";
import { TYPE_INFO } from "@/lib/display";
import { TYPE_EXPLAINED } from "@/lib/explain";
import { first, parseFilters, type Filters, type SearchParams } from "@/lib/filters";
import { findFramework, findGroup, findLanguage, frameworkNamed } from "@/lib/frameworks";
import { breadcrumbs, pageMetadata } from "@/lib/seo";
import { pageTitle, panel, sectionTitle, textLink } from "../ui";
import { FrameworkPanel } from "./framework-panel";
import { GuideLink } from "./guide-link";
import { ItemList } from "./item-list";
import { JsonLd } from "./json-ld";
import { DidYouMean, findOtherSearches, NothingFound } from "./nothing-found";
import { RepoFilters } from "./repo-filters";
import { SortLinks } from "./sort-links";

const INTRO: Record<ItemType, string> = {
  model: "New and trending AI models from Hugging Face, ranked by how fast they are gaining likes.",
  paper: "New and trending AI research papers from arXiv, ranked by how fast they are gaining upvotes.",
  repo: "New open-source AI projects and developer tools on GitHub, ranked by how fast they are gaining stars.",
};

type Props = { searchParams: Promise<SearchParams> };

export async function typeMetadata(type: ItemType, searchParams: Props["searchParams"]): Promise<Metadata> {
  const { plural, path } = TYPE_INFO[type];
  const params = await searchParams;
  const { sort, code, ...choice } = parseFilters(params);
  return pageMetadata({
    title: `Trending AI ${plural} | ModelPulse`,
    description: INTRO[type],
    path,
    // Later pages and other orders of the list are for browsing, not for search results.
    indexable: !first(params.cursor) && !sort && !code && !(type === "repo" && (choice.q || choice.stack || choice.framework)),
  });
}

/** "Rust repos", "Agent frameworks", "LangChain in Python" or "Results for “craft”". */
function repoTitle({ q, stack, framework }: Filters): string {
  if (q) return `Results for “${q}”`;
  const language = findLanguage(stack)?.name;
  const name = findFramework(framework)?.name ?? findGroup(framework)?.name;
  if (name) return language ? `${name} in ${language}` : name;
  return language ? `${language} repos` : "Repos";
}

/** The shared page behind /models, /papers and /repos. */
export async function TypePage({ type, searchParams }: { type: ItemType } & Props) {
  const params = await searchParams;
  const cursor = first(params.cursor);
  const { sort, code, q, stack, framework } = parseFilters(params);
  const choice = type === "repo" ? { q, stack, framework } : {};
  const filters: Filters = { type, sort, ...choice, ...(type === "paper" && { code }) };
  const known = type === "repo" && !cursor ? findFramework(framework) ?? frameworkNamed(q) : undefined;
  const [page, own] = await Promise.all([listPage(filters, cursor), known ? cachedFrameworkCard({ repo: known.repo }) : null]);
  // The framework itself is shown above the list.
  const shown = own ? { ...page, items: page.items.filter((item) => item.id !== own.id) } : page;
  const { plural, path } = TYPE_INFO[type];
  const missed = choice.q && !cursor && !own && !shown.items.length ? { q: choice.q, found: await findOtherSearches(choice.q, type) } : undefined;
  return (
    <div className="py-8 sm:py-10">
      <JsonLd data={breadcrumbs([plural, path])} />
      <h1 className={pageTitle}>{type === "repo" ? repoTitle(choice) : plural}</h1>
      {missed ? <DidYouMean {...missed} path={path} /> : <p className="mt-2 text-muted-foreground">{INTRO[type]}</p>}
      <p className="mt-2 mb-3 max-w-3xl text-sm text-muted-foreground">{TYPE_EXPLAINED[type].what} <GuideLink />{type === "repo" && <> · <Link href="/frameworks" className={`${textLink} -my-3 inline-block py-3`}>AI frameworks explained</Link></>}</p>
      {type === "repo" && <RepoFilters filters={{ ...choice, sort }} />}
      <SortLinks path={path} keep={choice} newest={Boolean(sort)} withCode={type === "paper" ? Boolean(code) : undefined} />
      {own && known && <FrameworkPanel framework={known} item={own} />}
      {own && framework && shown.items.length > 0 && <h2 className={`${sectionTitle} mb-3`}>New projects that mention {known!.name}</h2>}
      {missed && <NothingFound q={missed.q} type={type} />}
      {!missed && shown.items.length === 0 && (Object.values(choice).some(Boolean) ? (
        <p className={`${panel} p-6 text-center text-muted-foreground`}>{own ? "No other repos match right now." : "No repos match these filters. Try removing one."}</p>
      ) : (
        <p className="text-muted-foreground">{filters.code ? "No papers with code yet." : "Nothing here yet."} Check back after the next update.</p>
      ))}
      <ItemList key={`${sort}${filters.code}${cursor}${q}${stack}${framework}`} firstPage={shown} filters={filters} path={path} />
    </div>
  );
}
