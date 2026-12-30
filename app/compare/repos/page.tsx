import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { cachedFrameworks, listPage } from "@/lib/cached";
import { alignLines } from "@/lib/chart";
import { compareImagePath, comparePath, MAX_COMPARED, parseCompared, shortNames, standout, versus } from "@/lib/compare";
import { formatNumber } from "@/lib/display";
import type { SearchParams } from "@/lib/filters";
import { FRAMEWORK_GROUPS, FRAMEWORKS, frameworkOf, storedLanguage } from "@/lib/frameworks";
import { getComparable, getCompared, getHistory, type ComparedItem } from "@/lib/queries";
import { pageMetadata } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import { AddItem } from "../../components/add-item";
import { Breadcrumb } from "../../components/breadcrumb";
import { CompareRow, CompareTable, CompareTabs, Published } from "../../components/compare-table";
import { GrowthLines } from "../../components/growth-lines";
import { Icon } from "../../components/icons";
import { ShareLink } from "../../components/share-link";
import { pageTitle, panel, secondaryButton, sectionTitle } from "../../ui";

type Props = { searchParams: Promise<SearchParams> };

// The page and its metadata ask for the same repos; the database is asked once.
const load = cache(async (asked: string) => {
  const repos = await getCompared(parseCompared(asked), "repo");
  const histories = await Promise.all(repos.map(({ id }) => getHistory({ id, type: "repo" })));
  return { repos, histories, hasPicture: repos.length > 1 && alignLines(histories) !== null };
});

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const slugs = parseCompared((await searchParams).r);
  const { repos, hasPicture } = await load(slugs.join());
  const several = repos.length > 1;
  return pageMetadata({
    title: several ? `${versus(repos)}: GitHub Star Growth | ModelPulse` : "Compare GitHub Star Growth of AI Repos | ModelPulse",
    description: several
      ? `See which is growing faster on GitHub: ${versus(repos)}. New stars day by day, in one chart.`
      : "Put up to three AI repos in one chart and see which is gaining GitHub stars faster. Share the chart as a link or a picture.",
    path: "/compare/repos",
    indexable: slugs.length === 0,
    image: hasPicture ? compareImagePath(repos.map((repo) => repo.slug)) : undefined,
  });
}

const signed = (value: number) => `${value > 0 ? "+" : ""}${formatNumber(value)}`;

function RepoTable({ repos }: { repos: ComparedItem[] }) {
  const highest = (pick: (repo: ComparedItem) => number, label: string) => ({ index: standout(repos.map(pick), "high"), label });
  return (
    <CompareTable items={repos} type="repo" caption={versus(repos)}>
      <CompareRow name="What it does" items={repos} cells={repos.map((repo) => repo.text || "The source gives no description.")} />
      <CompareRow name="Stars" items={repos} best={highest((repo) => repo.stars, "Most")} cells={repos.map((repo) => formatNumber(repo.stars))} />
      <CompareRow name="Stars, last 7 days" items={repos} best={highest((repo) => repo.delta7d, "Fastest")} cells={repos.map((repo) => signed(repo.delta7d))} />
      <CompareRow name="Language" items={repos} cells={repos.map((repo) => storedLanguage(repo.language)?.name ?? repo.language ?? "Not stated")} />
      <CompareRow name="License" items={repos} cells={repos.map((repo) => repo.license ?? "Not stated")} />
      <CompareRow name="Reading level" items={repos} cells={repos.map((repo) => (repo.level ? <span key={repo.slug} className="capitalize">{repo.level}</span> : "Not rated yet"))} />
      <CompareRow name="Published" items={repos} cells={repos.map((repo) => <Published key={repo.slug} date={repo.publishedAt} />)} />
    </CompareTable>
  );
}

type Suggested = { href: string; label: string };

function Suggestions({ title, links }: { title: string; links: Suggested[] }) {
  if (!links.length) return null;
  return (
    <section className="mt-8">
      <h2 className={sectionTitle}>{title}</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {links.map(({ href, label }) => (
          <li key={href} className="max-w-full"><Link href={href} rel="nofollow" prefetch={false} className={`${secondaryButton} py-2 break-words`}>{label}</Link></li>
        ))}
      </ul>
    </section>
  );
}

/** The two best-known frameworks of each group, against each other. */
async function popularPairs(): Promise<Suggested[]> {
  const items = await cachedFrameworks();
  return FRAMEWORK_GROUPS.flatMap((group) => {
    const pair = FRAMEWORKS.filter(({ id, group: own }) => own === group.id && items[id])
      .sort((a, b) => items[b.id]!.metric - items[a.id]!.metric).slice(0, 2);
    return pair.length === 2 ? [{ href: comparePath(pair.map(({ id }) => items[id]!.slug), "repo"), label: pair.map(({ name }) => name).join(" vs ") }] : [];
  });
}

/** Today's top repos against each other, two by two. */
async function trendingNow(): Promise<Suggested[]> {
  const { items } = await listPage({ type: "repo" });
  return [0, 2, 4].map((start) => items.slice(start, start + 2)).filter((pair) => pair.length === 2)
    .map((pair) => ({ href: comparePath(pair.map(({ slug }) => slug), "repo"), label: pair.map(({ title }) => title).join(" vs ") }));
}

/** What to put next to one repo: other frameworks of its kind, or popular repos on the same topic. */
async function rivals(repo: ComparedItem): Promise<Suggested[]> {
  const framework = frameworkOf(repo.sourceId);
  const items = framework ? await cachedFrameworks() : {};
  const known = FRAMEWORKS.filter(({ id, group }) => group === framework?.group && id !== framework.id && items[id])
    .slice(0, 4).map(({ id, name }) => ({ title: name, slug: items[id]!.slug }));
  return (known.length ? known : await getComparable(repo.slug))
    .map(({ title, slug }) => ({ href: comparePath([repo.slug, slug], "repo"), label: `${framework?.name ?? repo.title} vs ${title}` }));
}

export default async function CompareReposPage({ searchParams }: Props) {
  const asked = parseCompared((await searchParams).r);
  const { repos, histories, hasPicture } = await load(asked.join());
  const slugs = repos.map((repo) => repo.slug);
  const names = shortNames(repos);
  const [suggested, trending] = await Promise.all([
    repos.length === 0 ? popularPairs() : repos.length === 1 ? rivals(repos[0]!) : [],
    repos.length === 0 ? trendingNow() : [],
  ]);
  const image = compareImagePath(slugs);

  return (
    <div className="py-6 sm:py-8">
      <Breadcrumb steps={[["Compare", "/compare"], ["Repo growth", "/compare/repos"]]} />
      <h1 className={`${pageTitle} mt-5`}>{repos.length > 1 ? versus(repos) : "Compare repo growth"}</h1>
      <p className="mt-2 text-muted-foreground">
        {repos.length > 1 ? "Which one is gaining GitHub stars faster?" : "Up to three repos in one chart, to see which is gaining GitHub stars faster."}
      </p>
      <CompareTabs type="repo" />
      {asked.length > repos.length && (
        <p role="status" className="mt-3 text-sm text-muted-foreground">Some repos in this link are no longer on ModelPulse.</p>
      )}

      <div className="mt-6 max-w-xl">
        {repos.length < MAX_COMPARED
          ? <AddItem slugs={slugs} type="repo" />
          : <p className="text-sm text-muted-foreground">Three is the most. Remove one below to add another.</p>}
      </div>

      <Suggestions title="Growing fast right now" links={trending} />
      {repos.length === 0 && <Suggestions title="Popular frameworks" links={suggested} />}
      {repos.length === 1 && (
        <>
          <p className="mt-4 text-sm text-muted-foreground">Now add a second repo to compare it with.</p>
          <Suggestions title={`Compare ${names[0]} with`} links={suggested} />
        </>
      )}
      {repos.length > 0 && (
        <section aria-label="Growth" className={`${panel} mt-6 p-4 sm:p-5`}>
          <GrowthLines key={slugs.join()} lines={repos.map((_, i) => ({ name: names[i]!, points: histories[i]! }))} />
        </section>
      )}
      {repos.length > 1 && (
        <div className="mt-4 flex flex-wrap gap-3">
          <ShareLink link={siteUrl(comparePath(slugs, "repo"))} label="Share this comparison" share={{ title: versus(repos) }} />
          {hasPicture && <a href={image} download={`${slugs.join("-vs-").slice(0, 100)}.png`} className={`${secondaryButton} gap-2`}>
            <Icon name="download" className="size-4.5" />Download as a picture
          </a>}
        </div>
      )}
      {repos.length > 0 && (
        <>
          <RepoTable repos={repos} />
          <p className="mt-4 max-w-3xl text-sm text-muted-foreground">
            Stars show interest, not quality. “New stars” counts from the first day in the chart, so a small repo and a famous one can be compared fairly.
          </p>
        </>
      )}
    </div>
  );
}
