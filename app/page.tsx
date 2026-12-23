import Link from "next/link";
import { formatTime, tagLabel, tagPath, TYPE_INFO } from "@/lib/display";
import { getHome } from "@/lib/queries";
import { ItemGrid } from "./components/item-card";
import { SearchForm } from "./components/search-form";
import { chip, sectionTitle, textLink } from "./ui";

export const dynamic = "force-dynamic"; // cached with on-demand refresh in step 7

export default async function Home() {
  const { top, newThisWeek, tags, lastUpdated } = await getHome();
  return (
    <>
      <section className="hero-glow py-10 sm:py-14">
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">What&apos;s trending in AI</h1>
        <p className="mt-3 max-w-xl text-muted-foreground sm:text-lg">
          New models, papers and repos, explained in plain English.
        </p>
        <SearchForm />
        {tags.length > 0 && (
          <ul aria-label="Browse by tag" className="mt-5 flex flex-wrap gap-1.5">
            {tags.map(({ tag, count }) => (
              <li key={tag}>
                <Link href={tagPath(tag)} prefetch={false} className={`${chip} gap-1.5 hover:text-foreground`}>
                  {tagLabel(tag)} <span aria-label={`${count} items`}>{count}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {top.map(({ type, items }) => (
        <section key={type} className="mb-12">
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 className={sectionTitle}>Trending {TYPE_INFO[type].plural.toLowerCase()} today</h2>
            <Link href={TYPE_INFO[type].path} className={`${textLink} shrink-0 text-sm`}>
              See all<span className="sr-only"> {TYPE_INFO[type].plural.toLowerCase()}</span>
            </Link>
          </div>
          {items.length ? <ItemGrid items={items} /> : <p className="text-muted-foreground">Nothing here yet. Check back after the next update.</p>}
        </section>
      ))}

      {newThisWeek.length > 0 && (
        <section className="mb-12">
          <h2 className={`${sectionTitle} mb-3`}>New this week</h2>
          <ItemGrid items={newThisWeek} />
        </section>
      )}
      {lastUpdated && <p className="text-sm text-muted-foreground">Last updated {formatTime(lastUpdated)}</p>}
    </>
  );
}
