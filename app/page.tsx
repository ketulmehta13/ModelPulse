import Link from "next/link";
import { Fragment } from "react";
import { tagLabel, tagPath, TYPE_INFO } from "@/lib/display";
import { cachedSpotted } from "@/lib/cached";
import { getHome } from "@/lib/queries";
import { pageMetadata, website } from "@/lib/seo";
import { Icon } from "./components/icons";
import { ItemGrid } from "./components/item-card";
import { JsonLd } from "./components/json-ld";
import { NewSince } from "./components/new-since";
import { PulseLine } from "./components/pulse-line";
import { SpottedList } from "./components/spotted-list";
import { SearchForm } from "./components/search-form";
import { Ticker } from "./components/ticker";
import { YourTopics } from "./components/your-topics";
import { TOOLS } from "./explore";
import { card, chip, sectionTitle, textLink } from "./ui";

// Ingest refreshes the page when it finishes; this is the fallback.
export const revalidate = 3600;

export const metadata = pageMetadata({
  title: "ModelPulse: What's New and Trending in AI",
  description: "See which AI models, research papers and open-source repos are taking off right now, each explained in plain English.",
  path: "/",
});

export default async function Home() {
  const { top, newThisWeek, tags, justLanded } = await getHome();
  const spotted = (await cachedSpotted()).items.slice(0, 3);
  return (
    <>
      <JsonLd data={website()} />
      <section className="hero-glow pt-10 sm:pt-14">
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
          {"What's trending in AI".split(" ").map((word, i) => (
            <Fragment key={word}>
              {i > 0 && " "}
              <span className="rise inline-block" style={{ animationDelay: `${i * 70}ms` }}>{word}</span>
            </Fragment>
          ))}
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground sm:text-lg">
          The models, papers and code gaining ground right now, ranked by real growth and explained in plain English.
        </p>
        <SearchForm />
        <p className="mt-3 text-sm text-muted-foreground">
          New to AI? <Link href="/guide" className={`${textLink} -my-3 inline-block py-3`}>Start with the beginner&apos;s guide</Link>
        </p>
        {tags.length > 0 && (
          <ul aria-label="Browse by tag" className="mt-5 flex flex-wrap gap-2 lg:gap-1.5">
            {tags.map(({ tag, count }) => (
              <li key={tag}>
                <Link href={tagPath(tag)} prefetch={false} className={`${chip} min-h-8 gap-1.5 hover:text-foreground lg:min-h-0`}>
                  {tagLabel(tag)} <span aria-label={`${count} items`}>{count}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <PulseLine className="my-6" />
      </section>

      {justLanded.length > 0 && <Ticker items={justLanded} />}
      <NewSince />
      <YourTopics used={tags.map(({ tag }) => tag)} />

      <nav aria-labelledby="explore-title" className="mb-12">
        <h2 id="explore-title" className={`${sectionTitle} mb-3`}>What would you like to do?</h2>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {TOOLS.map(({ href, label, text, icon }) => (
            <li key={href}>
              <Link href={href} className={`${card} flex h-full flex-col gap-2 p-4 sm:flex-row sm:gap-3`}>
                <Icon name={icon} className="size-5 shrink-0 text-link" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {top.map(({ type, items }) => (
        <section key={type} className="later mb-12">
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 className={sectionTitle}>Trending {TYPE_INFO[type].plural.toLowerCase()} today</h2>
            <Link href={TYPE_INFO[type].path} className={`${textLink} -my-3 shrink-0 py-3 text-sm`}>
              See all<span className="sr-only"> {TYPE_INFO[type].plural.toLowerCase()}</span>
            </Link>
          </div>
          {items.length ? <ItemGrid items={items} /> : <p className="text-muted-foreground">Nothing here yet. Check back after the next update.</p>}
        </section>
      ))}

      {spotted.length > 0 && (
        <section className="later mb-12">
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 className={sectionTitle}>Spotted early</h2>
            <Link href="/spotted" className={`${textLink} -my-3 shrink-0 py-3 text-sm`}>See all<span className="sr-only"> repos we spotted early</span></Link>
          </div>
          <p className="mb-3 text-sm text-muted-foreground">Projects we listed while they were still small, and how far they have grown since.</p>
          <SpottedList items={spotted} />
        </section>
      )}

      {newThisWeek.length > 0 && (
        <section className="later mb-12">
          <h2 className={`${sectionTitle} mb-3`}>New this week</h2>
          <ItemGrid items={newThisWeek} />
        </section>
      )}
    </>
  );
}
