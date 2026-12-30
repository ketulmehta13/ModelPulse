import type { Metadata } from "next";
import Link from "next/link";
import { listPage } from "@/lib/cached";
import { comparePath, MAX_COMPARED, parseCompared, standout, versus } from "@/lib/compare";
import { formatNumber, TYPE_INFO } from "@/lib/display";
import type { SearchParams } from "@/lib/filters";
import { formatGb, memoryNeeded, VERSIONS } from "@/lib/hardware";
import { answersCost, formatUsd } from "@/lib/prices";
import { getCompared, getCosts, type ComparedItem, type ModelCost } from "@/lib/queries";
import { breadcrumbs, pageMetadata } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import { AddItem } from "../components/add-item";
import { ComputerSelect, RunsOn } from "../components/can-i-run-it";
import { CompareRow, CompareTable, CompareTabs, Published } from "../components/compare-table";
import { JsonLd } from "../components/json-ld";
import { ShareLink } from "../components/share-link";
import { pageTitle, panel, primaryButton, textLink } from "../ui";

type Props = { searchParams: Promise<SearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const slugs = parseCompared((await searchParams).m);
  const models = await getCompared(slugs);
  return pageMetadata({
    title: models.length > 1 ? `${versus(models)} | ModelPulse` : "Compare AI Models Side by Side | ModelPulse",
    description: "Put up to three AI models side by side: what they do, the memory they need, growth, downloads and license.",
    path: "/compare",
    indexable: slugs.length === 0,
  });
}

const signed = (value: number) => `${value > 0 ? "+" : ""}${formatNumber(value)}`;

function ModelTable({ models, costs }: { models: ComparedItem[]; costs: Record<string, ModelCost> }) {
  const known = models.map(({ sourceId }) => costs[sourceId]);
  const memory = models.map(({ params }) => (params ? memoryNeeded(params, VERSIONS[0]) : undefined));
  const highest = (pick: (model: ComparedItem) => number, label: string) => ({ index: standout(models.map(pick), "high"), label });
  return (
    <CompareTable items={models} type="model" caption={versus(models)}>
      <CompareRow name="What it does" items={models} cells={models.map((model) => model.text || "The source gives no description.")} />
      <CompareRow name="Runs on your computer?" items={models} cells={models.map((model) => <RunsOn key={model.slug} params={model.params} />)} />
      <CompareRow name="Smallest memory needed" items={models} best={{ index: standout(memory, "low"), label: "Lowest" }}
        cells={memory.map((gb) => (gb === undefined ? "Size unknown" : `About ${formatGb(gb)}`))} />
      {known.some(Boolean) && (
        <CompareRow name="1,000 answers through a service" items={models} best={{ index: standout(known.map((cost) => cost && answersCost(cost)), "low"), label: "Cheapest" }}
          cells={known.map((cost) => (cost ? `About ${formatUsd(answersCost(cost))}` : "No price known"))} />
      )}
      {known.some((cost) => cost?.score) && (
        <CompareRow name="Score from people" items={models} best={{ index: standout(known.map((cost) => cost?.score), "high"), label: "Highest" }}
          cells={known.map((cost) => (cost?.score ? formatNumber(cost.score) : "Not tested"))} />
      )}
      <CompareRow name={`${TYPE_INFO.model.metric}, last 7 days`} items={models} best={highest((model) => model.delta7d, "Fastest")} cells={models.map((model) => signed(model.delta7d))} />
      <CompareRow name="Likes" items={models} best={highest((model) => model.likes, "Most")} cells={models.map((model) => formatNumber(model.likes))} />
      <CompareRow name="Downloads (30 days)" items={models} best={highest((model) => model.downloads, "Most")} cells={models.map((model) => formatNumber(model.downloads))} />
      <CompareRow name="License" items={models} cells={models.map((model) => model.license ?? "Not stated")} />
      <CompareRow name="Reading level" items={models} cells={models.map((model) => (model.level ? <span key={model.slug} className="capitalize">{model.level}</span> : "Not rated yet"))} />
      <CompareRow name="Published" items={models} cells={models.map((model) => <Published key={model.slug} date={model.publishedAt} />)} />
    </CompareTable>
  );
}

export default async function ComparePage({ searchParams }: Props) {
  const asked = parseCompared((await searchParams).m);
  const models = await getCompared(asked);
  const slugs = models.map((model) => model.slug);
  const costs = await getCosts(models.map(({ sourceId }) => sourceId));
  const top = models.length ? [] : (await listPage({ type: "model" })).items.slice(0, MAX_COMPARED);

  return (
    <div className="py-8 sm:py-10">
      <JsonLd data={breadcrumbs(["Compare", "/compare"])} />
      <h1 className={pageTitle}>Compare models</h1>
      <p className="mt-2 text-muted-foreground">Up to three models side by side, to help you pick one.</p>
      <CompareTabs type="model" />
      {asked.length > models.length && (
        <p role="status" className="mt-3 text-sm text-muted-foreground">Some models in this link are no longer on ModelPulse.</p>
      )}

      <div className="mt-6 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
        {models.length < MAX_COMPARED
          ? <AddItem slugs={slugs} />
          : <p className="self-center text-sm text-muted-foreground sm:pt-6">Three is the most. Remove one to add another.</p>}
        {models.length > 0 && <div><ComputerSelect /></div>}
        {models.length > 1 && <ShareLink link={siteUrl(comparePath(slugs))} label="Share this comparison" share={{ title: versus(models) }} />}
      </div>

      {models.length ? (
        <>
          {models.length === 1 && <p className="mt-4 text-sm text-muted-foreground">Now add a second model to compare it with.</p>}
          <ModelTable models={models} costs={costs} />
          <p className="mt-4 max-w-3xl text-sm text-muted-foreground">
            Memory is an estimate for the 4-bit version. Likes and downloads show popularity, not quality. <Link href="/prices" className={textLink}>Prices and scores</Link> are known for some models only, and that page explains them.
          </p>
        </>
      ) : (
        <div className={`${panel} mt-6 p-6 text-center`}>
          <p className="font-semibold">Nothing to compare yet</p>
          <p className="mt-1 text-muted-foreground">Add a model above, or press Compare on any model page.</p>
          {top.length > 1 && <Link href={comparePath(top.map((model) => model.slug))} rel="nofollow" className={`${primaryButton} mt-4`}>Compare today&apos;s top {top.length}</Link>}
          <p className="mt-2 text-sm"><Link href="/models" className={`${textLink} inline-block py-3`}>Browse all models</Link></p>
        </div>
      )}
    </div>
  );
}
