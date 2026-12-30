import Link from "next/link";
import { cachedSearchWords, cachedTagCounts, listPage } from "@/lib/cached";
import { QUESTION_MAX } from "@/lib/ask";
import type { ItemType } from "@/lib/constants";
import { tagLabel, tagPath, TYPE_INFO } from "@/lib/display";
import { withFilters } from "@/lib/address";
import { otherSearches } from "@/lib/similar";
import { chip, panel, secondaryButton, sectionTitle, textLink } from "../ui";
import { Icon } from "./icons";
import { ItemGrid } from "./item-card";

/** Where a search that found nothing could go instead: only searches that do find something. */
export async function findOtherSearches(q: string, type?: ItemType) {
  const finds = async (search: string, only?: ItemType) => (await listPage({ q: search, type: only })).items.length > 0;
  const [everywhere, words] = await Promise.all([finds(q), cachedSearchWords()]);
  const others = otherSearches(q, words);
  const useful = await Promise.all(others.map((search) => finds(search, type)));
  return { everywhere, others: others.filter((_, index) => useful[index]).slice(0, 4) };
}

/** Goes right under the title, so nobody has to scroll past the filters to see it. */
export function DidYouMean({ q, path, found: { everywhere, others } }: { q: string; path: string; found: Awaited<ReturnType<typeof findOtherSearches>> }) {
  return (
    <div className="mt-2 mb-6" role="status">
      <p className="text-muted-foreground">Nothing found{everywhere ? " with these filters" : ""}.{!everywhere && !others.length && " Check the spelling, or try a shorter word."}</p>
      {everywhere && <p className="mt-3"><Link href={withFilters("/trending", { q })} prefetch={false} className={secondaryButton}>Search everything for “{q}”</Link></p>}
      {!everywhere && others.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="font-medium">Did you mean</span>
          {others.map((search) => <Link key={search} href={withFilters(path, { q: search })} prefetch={false} className={`${secondaryButton} max-w-full break-words`}>{search}</Link>)}
        </div>
      )}
    </div>
  );
}

/** Ways on from a search that found nothing. */
export async function NothingFound({ q, type }: { q: string; type?: ItemType }) {
  const [tags, trending] = await Promise.all([cachedTagCounts(), listPage(type ? { type } : {})]);
  const popular = [...tags].sort((a, b) => b.count - a.count).slice(0, 8);
  const question = `What is ${q}?`.slice(0, QUESTION_MAX);
  return (
    <>
      <div className={`${panel} grid gap-6 p-5 sm:p-6 md:grid-cols-2`}>
        <section aria-label="Ask instead">
          <h2 className="flex items-center gap-2 font-semibold"><Icon name="message" className="size-4.5 text-link" />Ask instead</h2>
          <p className="mt-2 mb-4 text-sm text-muted-foreground">Describe what you are looking for in your own words and get a short answer.</p>
          <Link href={`/ask?${new URLSearchParams({ question })}`} prefetch={false} rel="nofollow" className={secondaryButton}>Ask about AI</Link>
        </section>
        {popular.length > 0 && (
          <section aria-label="Popular topics">
            <h2 className="font-semibold">Popular topics</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {popular.map(({ tag }) => (
                <li key={tag}><Link href={tagPath(tag)} prefetch={false} className={`${chip} min-h-9 hover:text-foreground`}>{tagLabel(tag)}</Link></li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {trending.items.length > 0 && (
        <section aria-labelledby="trending-now" className="mt-10">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 id="trending-now" className={sectionTitle}>Trending now</h2>
            <Link href={type ? TYPE_INFO[type].path : "/trending"} className={`${textLink} -my-3 shrink-0 py-3 text-sm`}>See all</Link>
          </div>
          <ItemGrid items={trending.items.slice(0, 3)} />
        </section>
      )}
    </>
  );
}
