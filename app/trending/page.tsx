import type { Metadata } from "next";
import Link from "next/link";
import { cachedFrameworkCard, cachedLicenses, listPage } from "@/lib/cached";
import { AI_TAGS, ITEM_TYPES } from "@/lib/constants";
import { formatDate, tagLabel, TYPE_INFO } from "@/lib/display";
import { parseTopics, withFilters } from "@/lib/address";
import { first, parseFilters, type SearchParams } from "@/lib/filters";
import { frameworkNamed } from "@/lib/frameworks";
import { breadcrumbs, pageMetadata } from "@/lib/seo";
import { FitsField, FitsMine } from "../components/can-i-run-it";
import { FrameworkPanel } from "../components/framework-panel";
import { ItemList } from "../components/item-list";
import { JsonLd } from "../components/json-ld";
import { MainSearch } from "../components/main-search";
import { DidYouMean, findOtherSearches, NothingFound } from "../components/nothing-found";
import { SearchBox } from "../components/search-box";
import { field, pageTitle, panel, primaryButton, secondaryButton } from "../ui";

type Props = { searchParams: Promise<SearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  return pageMetadata({
    title: "Trending in AI: Models, Papers & Repos | ModelPulse",
    description: "The fastest-growing AI models, papers and open-source repos. Filter by type, tag, license and date.",
    path: "/trending",
    indexable: !Object.values(parseFilters(params)).some(Boolean) && !first(params.cursor),
  });
}

const label = "mb-1 block text-xs text-muted-foreground";

export default async function TrendingPage({ searchParams }: Props) {
  const params = await searchParams;
  const filters = parseFilters(params);
  const cursor = first(params.cursor);
  const known = !cursor && (!filters.type || filters.type === "repo") ? frameworkNamed(filters.q) : undefined;
  const [found, licenses, own] = await Promise.all([listPage(filters, cursor), cachedLicenses(), known ? cachedFrameworkCard({ repo: known.repo }) : null]);
  // The framework itself is shown above the list.
  const page = own ? { ...found, items: found.items.filter((item) => item.id !== own.id) } : found;
  const topicNames = parseTopics(filters.topics ?? "").map(tagLabel).join(", ");
  const filtered = Object.values(filters).some(Boolean);
  // Keep a license from the URL selectable even if it is too rare for the list.
  const licenseOptions = [...new Set([...licenses, ...(filters.license ? [filters.license] : [])])];
  const address = withFilters("/trending", filters, cursor);
  // These two filters fit one type only, so with another type nothing can match.
  const clash = filters.fits && filters.type && filters.type !== "model" ? "“Runs on” works for models only. Set the type to Models."
    : filters.code && filters.type && filters.type !== "paper" ? "“Papers with code” works for papers only. Set the type to Papers." : undefined;
  const missed = filters.q && !cursor && !own && !clash && !page.items.length ? { q: filters.q, found: await findOtherSearches(filters.q) } : undefined;

  return (
    <div className="py-8 sm:py-10">
      <JsonLd data={breadcrumbs(["Trending", "/trending"])} />
      <h1 className={pageTitle}>{filters.q ? <>Results for “{filters.q}”</> : filters.since ? "New on ModelPulse" : filters.topics ? "Your topics" : filters.sort ? "Newest" : "Trending"}</h1>
      {missed ? <DidYouMean {...missed} path="/trending" /> : <p className="mt-2 mb-6 text-muted-foreground">{filters.since ? `Found since ${formatDate(Number(filters.since))}, ${filters.sort ? "newest" : "fastest-growing"} first.` : filters.topics ? `${filters.sort ? "Newest" : "Trending"} in ${topicNames}.` : filters.sort ? "The latest models, papers and repos, newest first." : filters.q ? "Matching names first, then the fastest-growing that mention it." : "Ranked by recent growth, not total size."}</p>}

      {/* A plain form: filters live in the URL and work without JavaScript. */}
      <form key={`filters ${address}`} action="/trending" className={`${panel} mb-6 grid grid-cols-2 items-end gap-3 p-4 sm:grid-cols-3 lg:grid-cols-6`}>
        {filters.topics && <input type="hidden" name="topics" value={filters.topics} />}
        {filters.stack && <input type="hidden" name="stack" value={filters.stack} />}
        {filters.framework && <input type="hidden" name="framework" value={filters.framework} />}
        {filters.since && <input type="hidden" name="since" value={filters.since} />}
        <MainSearch className="col-span-full">
          <label htmlFor="q" className={label}>Search</label>
          <SearchBox id="q" defaultValue={filters.q} placeholder="Name, topic or author" />
        </MainSearch>
        <div>
          <label htmlFor="type" className={label}>Type</label>
          <select id="type" name="type" defaultValue={filters.type ?? ""} className={field}>
            <option value="">All types</option>
            {ITEM_TYPES.map((type) => <option key={type} value={type}>{TYPE_INFO[type].plural}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="tag" className={label}>Tag</label>
          <select id="tag" name="tag" defaultValue={filters.tag ?? ""} className={field}>
            <option value="">All tags</option>
            {AI_TAGS.map((tag) => <option key={tag} value={tag}>{tagLabel(tag)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="license" className={label}>License</label>
          <select id="license" name="license" defaultValue={filters.license ?? ""} className={field}>
            <option value="">Any license</option>
            {licenseOptions.map((license) => <option key={license} value={license}>{license}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="window" className={label}>Published</label>
          <select id="window" name="window" defaultValue={filters.window ?? ""} className={field}>
            <option value="">Any time</option>
            <option value="24h">Last 24 hours</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
        </div>
        <div>
          <label htmlFor="fits" className={label}>Runs on</label>
          <FitsField id="fits" defaultValue={filters.fits} />
        </div>
        <div>
          <label htmlFor="sort" className={label}>Sort by</label>
          <select id="sort" name="sort" defaultValue={filters.sort ?? ""} className={field}>
            <option value="">{filters.q ? "Best match" : "Trending"}</option>
            <option value="new">Newest</option>
          </select>
        </div>
        <div className="col-span-full flex flex-wrap gap-x-6 text-sm lg:col-span-3">
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="open" value="1" defaultChecked={Boolean(filters.open)} className="size-4 accent-primary" />
            Open weights only
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="code" value="1" defaultChecked={Boolean(filters.code)} className="size-4 accent-primary" />
            Papers with code
          </label>
        </div>
        <div className="col-span-full flex flex-wrap gap-3 sm:justify-end lg:col-span-3">
          <FitsMine filters={filters} />
          {filtered && <Link href="/trending" className={secondaryButton}>Clear</Link>}
          <button className={primaryButton}>Apply filters</button>
        </div>
      </form>

      {own && known && <FrameworkPanel framework={known} item={own} />}
      {page.items.length ? (
        <ItemList key={address} firstPage={page} filters={filters} path="/trending" />
      ) : missed ? <NothingFound q={missed.q} /> : (
        <p className={`${panel} p-6 text-center text-muted-foreground`}>
          {own ? "Nothing else matches right now." : clash ?? (filtered ? "Nothing matches these filters. Try removing one." : "Nothing here yet. Check back after the next update.")}
        </p>
      )}
    </div>
  );
}
