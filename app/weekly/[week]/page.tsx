import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ITEM_TYPES, type ItemType } from "@/lib/constants";
import { formatCompact, formatDate, formatOwners, itemPath, TYPE_INFO } from "@/lib/display";
import { getDigest, getDigestWeeks, type DigestEntry } from "@/lib/queries";
import { breadcrumbs, digestJsonLd, pageMetadata } from "@/lib/seo";
import { weekDays, weekPath } from "@/lib/week";
import { TagList } from "../../components/badges";
import { JsonLd } from "../../components/json-ld";
import { pageTitle, panel, secondaryButton, sectionTitle } from "../../ui";

type Props = { params: Promise<{ week: string }> };

// The newest week is built with the site and older ones on their first visit, then refreshed at most once an hour.
export const revalidate = 3600;
export const generateStaticParams = async () => (await getDigestWeeks()).slice(0, 1).map(({ week }) => ({ week }));

const load = cache(async (week: string) => {
  const days = weekDays(week);
  const digest = days && (await getDigest(week));
  return digest ? { ...digest, dates: `${formatDate(days.monday)} to ${formatDate(days.sunday)}` } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { week } = await params;
  const digest = await load(week);
  if (!digest) return {};
  return pageMetadata({
    title: `Weekly AI Digest, ${digest.dates} | ModelPulse`,
    description: `The fastest-growing AI models, papers and open-source repos from ${digest.dates}, each explained in plain English.`,
    path: weekPath(week),
  });
}

function Entry({ entry, rank, type }: { entry: DigestEntry; rank: number; type: ItemType }) {
  return (
    <li className="flex gap-3 border-t border-border py-5 first:border-t-0 sm:gap-5">
      <span aria-hidden="true" className="w-6 shrink-0 text-right text-lg font-semibold text-muted-foreground tabular-nums">{rank}</span>
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold break-words">
          <Link href={itemPath(entry)} prefetch={false} className="-my-2.5 inline-block py-2.5 transition-colors duration-150 hover:text-link">{entry.title}</Link>
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {entry.owners.length > 0 && <>{formatOwners(entry.owners)} · </>}
          +{formatCompact(entry.growth)} {TYPE_INFO[type].metric.toLowerCase()} in 7 days
        </p>
        <p className="mt-2 line-clamp-3 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:line-clamp-none">{entry.text}</p>
        <TagList tags={entry.tags} className="mt-3" />
      </div>
    </li>
  );
}

export default async function DigestPage({ params }: Props) {
  const { week } = await params;
  const digest = await load(week);
  if (!digest) notFound();
  const groups = ITEM_TYPES.map((type) => ({ type, entries: digest.entries.filter((entry) => entry.type === type) }))
    .filter((group) => group.entries.length > 0);

  return (
    <div className="py-8 sm:py-10">
      <JsonLd data={breadcrumbs(["Weekly digest", weekPath(week)])} />
      <JsonLd data={digestJsonLd(week, digest.dates, groups.flatMap((group) => group.entries))} />
      <h1 className={pageTitle}>Weekly digest</h1>
      <p className="mt-2 text-muted-foreground">
        {digest.dates}. The fastest-growing models, papers and repos{digest.current && ", updated until the week ends"}.
      </p>

      {groups.map(({ type, entries }) => (
        <section key={type} className="mt-8">
          <h2 className={`${sectionTitle} mb-3`}>Top {TYPE_INFO[type].plural.toLowerCase()}</h2>
          <ol className={`${panel} px-4 sm:px-6`}>
            {entries.map((entry, i) => <Entry key={entry.id} entry={entry} rank={i + 1} type={type} />)}
          </ol>
        </section>
      ))}

      {(digest.older || digest.newer) && (
        <nav aria-label="Other weeks" className="mt-8 flex flex-wrap justify-between gap-3">
          {digest.older && <Link href={weekPath(digest.older)} className={secondaryButton}>Older week</Link>}
          {digest.newer && <Link href={weekPath(digest.newer)} className={`${secondaryButton} ml-auto`}>Newer week</Link>}
        </nav>
      )}
    </div>
  );
}
