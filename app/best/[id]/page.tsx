import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BEST_FLOOR, BEST_LISTS, BEST_MIN, bestName, bestPath, findBest } from "@/lib/best";
import { cachedBest } from "@/lib/cached";
import { formatNumber, formatOwners, itemPath, metricWord, TYPE_INFO } from "@/lib/display";
import { METRIC_EXPLAINED } from "@/lib/explain";
import { formatGb, memoryNeeded, VERSIONS } from "@/lib/hardware";
import type { BestCard } from "@/lib/queries";
import { listJsonLd, pageMetadata } from "@/lib/seo";
import { Breadcrumb } from "../../components/breadcrumb";
import { JsonLd } from "../../components/json-ld";
import { SaveButton } from "../../components/save-button";
import { chip, pageTitle, panel, secondaryButton, sectionTitle, textLink } from "../../ui";

type Props = { params: Promise<{ id: string }> };

export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => BEST_LISTS.map(({ id }) => ({ id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const list = findBest((await params).id);
  if (!list) return {};
  const { items } = await cachedBest(list.id);
  return pageMetadata({
    title: `${bestName(list)} | ModelPulse`,
    description: `${list.intro} See the ${TYPE_INFO[list.type].metric.toLowerCase()} and license of each.`,
    path: bestPath(list.id),
    indexable: items.length >= BEST_MIN,
  });
}

function Entry({ item, rank }: { item: BestCard; rank: number }) {
  return (
    <li className="flex gap-3 border-t border-border py-5 first:border-t-0 sm:gap-5">
      <span aria-hidden="true" className="w-6 shrink-0 text-right text-lg font-semibold text-muted-foreground tabular-nums">{rank}</span>
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold break-words">
          <Link href={itemPath(item)} prefetch={false} className="-my-2.5 inline-block py-2.5 transition-colors duration-150 hover:text-link">{item.title}</Link>
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {item.owners.length > 0 && <>{formatOwners(item.owners)} · </>}
          {formatNumber(item.metric)} {metricWord(item.type, item.metric)}
          {item.delta7d > 0 && <> · +{formatNumber(item.delta7d)} this week</>}
        </p>
        <p className="mt-2 line-clamp-3 max-w-3xl text-sm leading-relaxed break-words text-muted-foreground">{item.text}</p>
        <p className="mt-3 flex flex-wrap gap-2">
          {item.type === "model" && item.params !== undefined && item.params > 0 && <span className={chip}>Needs about {formatGb(memoryNeeded(item.params, VERSIONS[0]))}</span>}
          {item.stack && <span className={chip}>{item.stack}</span>}
          {item.license && <span className={chip}>License: {item.license}</span>}
        </p>
      </div>
      <SaveButton id={item.id} title={item.title} />
    </li>
  );
}

export default async function BestPage({ params }: Props) {
  const list = findBest((await params).id);
  if (!list) notFound();
  const { items, total } = await cachedBest(list.id);
  const name = bestName(list);
  const { plural, metric } = TYPE_INFO[list.type];
  const others = BEST_LISTS.filter(({ id }) => id !== list.id);
  return (
    <div className="py-6 sm:py-8">
      <JsonLd data={listJsonLd(name, bestPath(list.id), items.map((item) => ({ name: item.title, path: itemPath(item) })))} />
      <Breadcrumb steps={[["Best for", "/best"], [list.title.charAt(0).toUpperCase() + list.title.slice(1), bestPath(list.id)]]} />
      <h1 className={`${pageTitle} mt-5`}>{name}</h1>
      <p className="mt-2 max-w-3xl leading-relaxed">{list.intro}</p>

      <section className={`${panel} mt-6 p-5 sm:p-6`}>
        <h2 className={sectionTitle}>Before you choose</h2>
        <ul className="mt-2 max-w-3xl list-disc space-y-2 pl-5 text-sm leading-relaxed">
          {list.tips.map((tip) => <li key={tip}>{tip}</li>)}
        </ul>
        {list.type === "model" && <p className="mt-3 text-sm"><Link href="/trending?type=model#fits" className={`${textLink} -my-3 inline-block py-3`}>See which models your own computer can run</Link></p>}
      </section>

      <section className="mt-10">
        <h2 className={`${sectionTitle} mb-3`}>{items.length > 1 ? `The ${items.length} most ${list.type === "model" ? "liked" : "starred"} right now` : "Right now"}</h2>
        {items.length
          ? <ol className={`${panel} px-4 sm:px-6`}>{items.map((item, i) => <Entry key={item.id} item={item} rank={i + 1} />)}</ol>
          : <p className="text-muted-foreground">Nothing here yet. Check back after the next update.</p>}
      </section>

      <section className="mt-10 max-w-3xl">
        <h2 className={sectionTitle}>How we choose</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          We look at all the {plural.toLowerCase()} ModelPulse follows and keep the {list.rule}, with at least {BEST_FLOOR[list.type]} {metric.toLowerCase()}.
          {total > 0 && <> Today that is {formatNumber(total)}.</>} They are ordered by {metric.toLowerCase()}, and copies of the same one are left out. The list updates by itself.
          We have not tested them ourselves, and nobody can pay to be here. {METRIC_EXPLAINED[list.type].split(". ")[0]}.
        </p>
      </section>

      <section className="mt-10">
        <h2 className={`${sectionTitle} mb-3`}>More lists</h2>
        <ul className="flex flex-wrap gap-2">
          {others.map((other) => <li key={other.id} className="max-w-full"><Link href={bestPath(other.id)} prefetch={false} className={`${secondaryButton} py-2`}>{bestName(other)}</Link></li>)}
        </ul>
      </section>
    </div>
  );
}
