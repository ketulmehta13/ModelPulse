import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { cachedFrameworks, cachedMentions } from "@/lib/cached";
import { alignLines } from "@/lib/chart";
import { compareImagePath, comparePath, standout } from "@/lib/compare";
import { formatNumber, itemPath } from "@/lib/display";
import { FRAMEWORK_GUIDES } from "@/lib/framework-guides";
import { findPair, FRAMEWORK_PAIRS, pairFrameworks, pairId, pairName, pairPath, pairsWith } from "@/lib/framework-pairs";
import { frameworkPath } from "@/lib/frameworks";
import { comparableGrowth, weekCell } from "@/lib/growth";
import { getCompared, getHistory } from "@/lib/queries";
import { pageMetadata, questionsJsonLd } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import { Breadcrumb } from "../../components/breadcrumb";
import { GrowthLines } from "../../components/growth-lines";
import { JsonLd } from "../../components/json-ld";
import { PairLinks } from "../../components/pair-links";
import { ShareLink } from "../../components/share-link";
import { pageTitle, panel, secondaryButton, sectionTitle, textLink } from "../../ui";

type Props = { params: Promise<{ pair: string }> };

// Built with the site, then refreshed after each ingest and at most once an hour. Swapped names lead to the same page.
export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => FRAMEWORK_PAIRS.flatMap(({ ids: [a, b] }) => [{ pair: pairId([a, b]) }, { pair: pairId([b, a]) }]);

const loadRepos = cache(async (id: string) => {
  const items = await cachedFrameworks();
  const cards = findPair(id)!.pair.ids.flatMap((framework) => items[framework] ?? []);
  if (cards.length < 2) return null;
  const [repos, histories] = await Promise.all([getCompared(cards.map(({ slug }) => slug), "repo"), Promise.all(cards.map((card) => getHistory(card)))]);
  return repos.length < 2 ? null : { repos, histories, slugs: cards.map(({ slug }) => slug), hasPicture: alignLines(histories) !== null };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { pair: id } = await params;
  const found = findPair(id);
  if (!found || found.swapped) return {};
  const data = await loadRepos(id);
  return pageMetadata({
    title: `${pairName(found.pair)}: Which One to Choose? | ModelPulse`,
    description: found.pair.answer,
    path: pairPath(found.pair),
    image: data?.hasPicture ? compareImagePath(data.slugs) : undefined,
  });
}

export default async function PairPage({ params }: Props) {
  const { pair: id } = await params;
  const found = findPair(id);
  if (!found) notFound();
  if (found.swapped) permanentRedirect(pairPath(found.pair));
  const { pair } = found;
  const frameworks = pairFrameworks(pair);
  const [first, second] = frameworks;
  const name = pairName(pair);
  const [data, mentions] = await Promise.all([loadRepos(id), cachedMentions()]);
  const others = [...new Set(pair.ids.flatMap(pairsWith))].filter((other) => other !== pair);

  const numbers: { name: string; cells: string[]; best?: number }[] = data ? [
    { name: "Stars on GitHub", cells: data.repos.map(({ stars }) => formatNumber(stars)), best: standout(data.repos.map(({ stars }) => stars), "high") },
    { name: "New stars, last 7 days", cells: data.repos.map((repo) => weekCell(repo)), best: standout(comparableGrowth(data.repos), "high") },
    { name: "New projects here that name it", cells: pair.ids.map((framework) => formatNumber(mentions[framework] ?? 0)), best: standout(pair.ids.map((framework) => mentions[framework] ?? 0), "high") },
    { name: "Written mostly in", cells: pair.ids.map((_, i) => data.repos[i]!.language ?? "Not stated").map((language) => language.replace(/^./, (letter) => letter.toUpperCase())) },
    { name: "License", cells: data.repos.map(({ license }) => license ?? "Not stated") },
  ] : [];

  return (
    <article className="py-6 sm:py-8">
      <JsonLd data={questionsJsonLd([
        [`Which is better, ${first.name} or ${second.name}?`, pair.answer],
        [`Can you use ${first.name} and ${second.name} together?`, pair.together],
      ])} />
      <Breadcrumb steps={[["Compare", "/compare"], ["Frameworks", "/compare/frameworks"], [name, pairPath(pair)]]} />
      <h1 className={`${pageTitle} mt-5`}>{name}</h1>

      <section className={`${panel} mt-6 p-5 sm:p-6`}>
        <h2 className={sectionTitle}>Which one should you choose?</h2>
        <p className="mt-2 max-w-3xl leading-relaxed sm:text-lg">{pair.answer}</p>
      </section>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {frameworks.map((framework) => (
          <section key={framework.id} className={`${panel} flex flex-col p-5 sm:p-6`}>
            <h2 className={sectionTitle}>{framework.name}</h2>
            <p className="mt-2 leading-relaxed">{FRAMEWORK_GUIDES[framework.id]!.what}</p>
            <p className="mt-3 mb-2 leading-relaxed text-muted-foreground">Choose it when {FRAMEWORK_GUIDES[framework.id]!.when}</p>
            <Link href={frameworkPath(framework.id)} className={`${textLink} mt-auto inline-flex min-h-11 items-center self-start text-sm`}>More about {framework.name}</Link>
          </section>
        ))}
      </div>

      <section className="mt-10">
        <h2 className={`${sectionTitle} mb-3`}>The main differences</h2>
        <SideBySide caption={`Differences between ${first.name} and ${second.name}`} names={[first.name, second.name]}
          rows={pair.rows.map(([topic, a, b]) => ({ name: topic, cells: [a, b] }))} />
      </section>

      {data && (
        <section className="mt-10">
          <h2 className={sectionTitle}>Which one is growing faster?</h2>
          <p className="mt-1 mb-3 text-sm text-muted-foreground">Updated every few hours. Stars show interest, not quality.</p>
          <div className={`${panel} p-4 sm:p-5`}>
            <GrowthLines lines={frameworks.map((framework, i) => ({ name: framework.name, points: data.histories[i]! }))} />
          </div>
          <div className="mt-4"><SideBySide caption={`${name} in numbers`} names={[first.name, second.name]} rows={numbers} /></div>
          <div className="mt-4 flex flex-wrap gap-3">
            <ShareLink link={siteUrl(pairPath(pair))} label="Share this comparison" share={{ title: name }} />
            <Link href={comparePath(data.slugs, "repo")} rel="nofollow" prefetch={false} className={secondaryButton}>Add a third to the chart</Link>
          </div>
          <p className="mt-2 flex flex-wrap gap-x-5 text-sm">
            {data.repos.map(({ slug }, i) => (
              <Link key={slug} href={itemPath({ type: "repo", slug })} prefetch={false} className={`${textLink} inline-flex min-h-11 items-center`}>{frameworks[i]!.name} on GitHub, explained</Link>
            ))}
          </p>
        </section>
      )}

      <section className="mt-10">
        <h2 className={sectionTitle}>Can you use them together?</h2>
        <p className="mt-2 max-w-3xl leading-relaxed">{pair.together}</p>
      </section>

      {others.length > 0 && (
        <section className="mt-10">
          <h2 className={`${sectionTitle} mb-3`}>Related comparisons</h2>
          <PairLinks pairs={others} />
        </section>
      )}
    </article>
  );
}

/** Two columns on a wide screen. On phones each row becomes a small block with both names. */
function SideBySide({ caption, names, rows }: { caption: string; names: [string, string]; rows: { name: string; cells: string[]; best?: number }[] }) {
  return (
    // Roles are written out because phones show the rows as blocks, which removes the table meaning.
    <table role="table" className={`${panel} block w-full border-separate border-spacing-0 text-sm leading-relaxed md:table md:table-fixed`}>
      <caption className="sr-only">{caption}</caption>
      <thead role="rowgroup" className="hidden md:table-header-group">
        <tr role="row">
          <td role="cell" className="w-52" />
          {names.map((name) => <th role="columnheader" scope="col" key={name} className="border-l border-border px-5 py-4 text-left text-base font-semibold">{name}</th>)}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block md:table-row-group">
        {rows.map(({ name, cells, best }) => (
          <tr role="row" key={name} className="block border-t border-border px-4 py-4 first:border-t-0 md:table-row md:p-0">
            <th role="rowheader" scope="row" className="mb-1 block text-left font-semibold md:table-cell md:border-t md:border-border md:px-5 md:py-4 md:align-top md:font-medium md:text-muted-foreground">{name}</th>
            {cells.map((cell, i) => (
              <td role="cell" key={i} className="grid grid-cols-[2fr_3fr] gap-3 py-1.5 md:table-cell md:border-t md:border-l md:border-border md:px-5 md:py-4 md:align-top">
                <span className="text-muted-foreground md:hidden">{names[i]}</span>
                <span className="min-w-0 break-words">{cell}{best === i && <span className="ml-2 inline-block rounded-full border border-current px-2 text-xs whitespace-nowrap text-tone-repo">Most</span>}</span>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
