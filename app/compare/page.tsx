import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { listPage } from "@/lib/cached";
import { comparePath, MAX_COMPARED, parseCompared, standout } from "@/lib/compare";
import { formatNumber, formatOwners, itemPath, TYPE_INFO } from "@/lib/display";
import type { SearchParams } from "@/lib/filters";
import { formatGb, memoryNeeded, VERSIONS } from "@/lib/hardware";
import { getCompared, type ComparedModel } from "@/lib/queries";
import { breadcrumbs, pageMetadata } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import { AddModel } from "../components/add-model";
import { ComputerSelect, RunsOn } from "../components/can-i-run-it";
import { Icon } from "../components/icons";
import { JsonLd } from "../components/json-ld";
import { ShareLink } from "../components/share-link";
import { AgeNote } from "../components/time-ago";
import { iconButton, pageTitle, panel, primaryButton, textLink } from "../ui";

type Props = { searchParams: Promise<SearchParams> };

const versus = (models: ComparedModel[]) => models.map((model) => model.title).join(" vs ");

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

/** One row: its values, and optionally the label for the one that stands out. */
function Row({ name, models, cells, best }: { name: string; models: ComparedModel[]; cells: ReactNode[]; best?: { index: number; label: string } }) {
  return (
    // Roles are written out because phones show the rows as blocks, which removes the table meaning.
    <tr role="row" className="block border-t border-border px-4 py-4 lg:table-row lg:p-0">
      <th role="rowheader" scope="row" className="mb-1 block text-left text-sm font-semibold lg:mb-0 lg:table-cell lg:w-44 lg:border-t lg:border-border lg:px-5 lg:py-4 lg:align-top lg:font-medium lg:text-muted-foreground">
        {name}
      </th>
      {cells.map((cell, i) => (
        <td role="cell" key={models[i]!.slug} className="grid grid-cols-[2fr_3fr] gap-3 py-1.5 text-sm leading-relaxed lg:table-cell lg:border-t lg:border-l lg:border-border lg:px-5 lg:py-4 lg:align-top">
          <span className="line-clamp-2 self-start break-words text-muted-foreground lg:hidden">{models[i]!.title}</span>
          <span className="min-w-0 break-words">
            {cell}
            {best?.index === i && (
              <span className="ml-2 inline-block rounded-full border border-current px-2 text-xs whitespace-nowrap text-tone-repo">{best.label}</span>
            )}
          </span>
        </td>
      ))}
    </tr>
  );
}

function CompareTable({ models }: { models: ComparedModel[] }) {
  const slugs = models.map((model) => model.slug);
  const memory = models.map(({ params }) => (params ? memoryNeeded(params, VERSIONS[0]) : undefined));
  const highest = (pick: (model: ComparedModel) => number, label: string) => ({ index: standout(models.map(pick), "high"), label });
  return (
    <table role="table" className={`${panel} mt-6 block w-full border-separate border-spacing-0 lg:table lg:table-fixed`}>
      <caption className="sr-only">{versus(models)}</caption>
      <thead role="rowgroup" className="block lg:table-header-group">
        <tr role="row" className="block p-4 lg:table-row lg:p-0">
          <td role="cell" className="hidden lg:table-cell lg:w-44" />
          {models.map((model) => (
            <th role="columnheader" scope="col" key={model.slug} className="flex items-start gap-3 py-1.5 text-left font-normal lg:table-cell lg:border-l lg:border-border lg:p-5 lg:align-top">
              <div className="flex w-full items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link href={itemPath({ type: "model", slug: model.slug })} className="block text-lg leading-snug font-semibold break-words hover:underline">
                    {model.title}
                  </Link>
                  {model.owners.length > 0 && <span className="text-sm text-muted-foreground">By {formatOwners(model.owners)}</span>}
                </div>
                <Link href={comparePath(slugs.filter((slug) => slug !== model.slug))} rel="nofollow" scroll={false}
                  aria-label={`Remove ${model.title}`} title="Remove" className={`${iconButton} -mt-2 -mr-3 shrink-0`}>
                  <Icon name="x" className="size-4.5" />
                </Link>
              </div>
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block lg:table-row-group">
        <Row name="What it does" models={models} cells={models.map((model) => model.text || "The source gives no description.")} />
        <Row name="Runs on your computer?" models={models} cells={models.map((model) => <RunsOn key={model.slug} params={model.params} />)} />
        <Row name="Smallest memory needed" models={models} best={{ index: standout(memory, "low"), label: "Lowest" }}
          cells={memory.map((gb) => (gb === undefined ? "Size unknown" : `About ${formatGb(gb)}`))} />
        <Row name={`${TYPE_INFO.model.metric}, last 7 days`} models={models} best={highest((model) => model.delta7d, "Fastest")} cells={models.map((model) => signed(model.delta7d))} />
        <Row name="Likes" models={models} best={highest((model) => model.likes, "Most")} cells={models.map((model) => formatNumber(model.likes))} />
        <Row name="Downloads (30 days)" models={models} best={highest((model) => model.downloads, "Most")} cells={models.map((model) => formatNumber(model.downloads))} />
        <Row name="License" models={models} cells={models.map((model) => model.license ?? "Not stated")} />
        <Row name="Reading level" models={models} cells={models.map((model) => (model.level ? <span key={model.slug} className="capitalize">{model.level}</span> : "Not rated yet"))} />
        <Row name="Published" models={models} cells={models.map((model) => <Published key={model.slug} date={model.publishedAt} />)} />
      </tbody>
    </table>
  );
}

function Published({ date }: { date: string }) {
  return <><time dateTime={date}>{new Date(date).toLocaleDateString("en", { dateStyle: "medium", timeZone: "UTC" })}</time><AgeNote date={date} /></>;
}

export default async function ComparePage({ searchParams }: Props) {
  const asked = parseCompared((await searchParams).m);
  const models = await getCompared(asked);
  const slugs = models.map((model) => model.slug);
  const top = models.length ? [] : (await listPage({ type: "model" })).items.slice(0, MAX_COMPARED);

  return (
    <div className="py-8 sm:py-10">
      <JsonLd data={breadcrumbs(["Compare", "/compare"])} />
      <h1 className={pageTitle}>Compare models</h1>
      <p className="mt-2 text-muted-foreground">Up to three models side by side, to help you pick one.</p>
      {asked.length > models.length && (
        <p role="status" className="mt-3 text-sm text-muted-foreground">Some models in this link are no longer on ModelPulse.</p>
      )}

      <div className="mt-6 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
        {models.length < MAX_COMPARED
          ? <AddModel slugs={slugs} />
          : <p className="self-center text-sm text-muted-foreground sm:pt-6">Three is the most. Remove one to add another.</p>}
        {models.length > 0 && <div><ComputerSelect /></div>}
        {models.length > 1 && <ShareLink link={siteUrl(comparePath(slugs))} label="Share this comparison" share={{ title: versus(models) }} />}
      </div>

      {models.length ? (
        <>
          {models.length === 1 && <p className="mt-4 text-sm text-muted-foreground">Now add a second model to compare it with.</p>}
          <CompareTable models={models} />
          <p className="mt-4 max-w-3xl text-sm text-muted-foreground">
            This compares size, popularity and license. It does not measure which model gives better answers. Memory is an estimate for the 4-bit version.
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
