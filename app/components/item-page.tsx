import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { comparePath } from "@/lib/compare";
import { SPOTTED, type ItemType } from "@/lib/constants";
import { codeUrl, formatDate, formatNumber, formatOwners, formatTimes, itemPath, metricWord, tagLabel, TYPE_INFO } from "@/lib/display";
import { LEVEL_EXPLAINED, METRIC_EXPLAINED, TAG_EXPLAINED, TYPE_EXPLAINED } from "@/lib/explain";
import { findFramework, findGroup, frameworkOf, frameworkPath, languagePath, storedLanguage } from "@/lib/frameworks";
import { getCosts, getHistory, getItem, getModelSlug, getNewSlug, getRelated, listItems } from "@/lib/queries";
import { itemDescription, itemJsonLd, itemTitle, pageMetadata } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import { isIndexable } from "@/lib/visibility";
import { wordsIn } from "@/lib/words";
import { chip, pageTitle, panel, primaryButton, secondaryButton, sectionTitle, textLink } from "../ui";
import { TagList, TypeBadge } from "./badges";
import { Breadcrumb } from "./breadcrumb";
import { CanIRunIt } from "./can-i-run-it";
import { CostPanel } from "./cost-panel";
import { GetBadge } from "./get-badge";
import { GrowthChart } from "./growth-chart";
import { GuideLink } from "./guide-link";
import { Icon } from "./icons";
import { ItemGrid } from "./item-card";
import { JsonLd } from "./json-ld";
import { SaveButton } from "./save-button";
import { ShareLink } from "./share-link";
import { AgeNote } from "./time-ago";

const MADE_FROM: Record<string, string> = {
  quantized: "A compressed copy of", finetune: "Trained further from", adapter: "An add-on for", merge: "A mix of several models, including",
};

export type SlugParams = { params: Promise<{ slug: string }> };

// The page and its metadata ask for the same item; the database is asked once.
const loadItem = cache(getItem);

export async function itemMetadata(type: ItemType, params: SlugParams["params"]): Promise<Metadata> {
  const item = await loadItem(type, (await params).slug);
  if (!item) return {};
  return pageMetadata({
    title: itemTitle(item),
    description: itemDescription(item),
    path: itemPath(item),
    type: "article",
    // Never let a page that only repeats its source into search results.
    indexable: isIndexable(item),
  });
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className={`${panel} px-4 py-3`}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold">{value}</dd>
    </div>
  );
}

/** The shared page behind /models/[slug], /papers/[slug] and /repos/[slug]. */
export async function ItemPage({ type, params }: { type: ItemType } & SlugParams) {
  const { slug } = await params;
  const item = await loadItem(type, slug);
  if (!item) {
    const newSlug = await getNewSlug(type, slug);
    if (newSlug) permanentRedirect(itemPath({ type, slug: newSlug }));
    notFound();
  }

  const framework = type === "repo" ? frameworkOf(item.sourceId) : undefined;
  const [history, related, users, costs, baseSlug] = await Promise.all([
    getHistory({ id: String(item._id), type }), getRelated(item), framework ? listItems({ type, framework: framework.id }, undefined, 6) : null,
    type === "model" ? getCosts([item.sourceId]) : null,
    item.baseModel ? getModelSlug(item.baseModel) : undefined,
  ]);
  const language = storedLanguage(item.stack);
  const cost = costs?.[item.sourceId];
  const [baseOwner, baseName] = item.baseModel?.split("/") ?? [];
  const madeFrom = baseName && MADE_FROM[item.baseKind ?? ""];
  const words = item.ai ? wordsIn(`${item.ai.summary} ${item.ai.whyItMatters}`) : [];
  // Links to similar repos: same language, same kind of framework, or same framework named.
  const lists = [
    ...(language ? [{ name: language.name, href: languagePath(language.id) }] : []),
    ...(framework ? [{ name: `${framework.name} explained`, href: frameworkPath(framework.id) }, { name: findGroup(framework.group)!.name, href: `/repos?framework=${framework.group}` }] : []),
    ...(item.frameworks ?? []).flatMap((id) => findFramework(id) ?? []).map(({ id, name }) => ({ name, href: frameworkPath(id) })),
  ];
  const info = TYPE_INFO[type];
  const { likes = 0, downloads = 0, stars = 0, upvotes = 0 } = item.metrics ?? {};
  const signed = (value: number) => `${value > 0 ? "+" : ""}${formatNumber(value)}`;
  const stats: [string, string][] = [
    ...(type === "model" ? [["Likes", formatNumber(likes)], ["Downloads (30 days)", formatNumber(downloads)]] as [string, string][] : []),
    ...(type === "paper" ? [["Upvotes", formatNumber(upvotes)]] as [string, string][] : []),
    ...(type === "repo" ? [["Stars", formatNumber(stars)]] as [string, string][] : []),
    [`${info.metric}, last 24 hours`, signed(item.trend?.delta24h ?? 0)],
    [`${info.metric}, last 7 days`, signed(item.trend?.delta7d ?? 0)],
  ];

  const basics: [string, string][] = [
    [`What is a ${info.label.toLowerCase()}?`, `${TYPE_EXPLAINED[type].what} ${TYPE_EXPLAINED[type].use}`],
    [`What do ${info.metric.toLowerCase()} tell you?`, METRIC_EXPLAINED[type]],
    ...(item.ai ? [[`Reading level: ${item.ai.level}`, LEVEL_EXPLAINED[item.ai.level]] as [string, string]] : []),
    ...item.aiTags.map((tag): [string, string] => [tagLabel(tag), TAG_EXPLAINED[tag]]),
  ];

  return (
    <article className="py-6 sm:py-8">
      <JsonLd data={itemJsonLd(item)} />
      <Breadcrumb steps={[[info.plural, info.path], [item.title, itemPath(item)]]} />

      <header className="mt-5">
        <div className="flex flex-wrap items-center gap-2">
          <TypeBadge type={type} />
          {item.ai && <span className={`${chip} capitalize`}>{item.ai.level}</span>}
          {item.license && <span className={chip}>License: {item.license === "other" ? "own rules" : item.license}</span>}
          {lists.map(({ name, href }) => (
            <Link key={href} href={href} prefetch={false} className={`${chip} relative after:absolute after:-inset-x-1 after:-inset-y-2 hover:text-foreground`}>{name}</Link>
          ))}
        </div>
        <h1 className={`${pageTitle} mt-3`}>{item.title}</h1>
        <p className="mt-2 text-muted-foreground">
          {item.orgOrAuthors.length > 0 && <>By {formatOwners(item.orgOrAuthors)} · </>}
          Published <time dateTime={item.publishedAt.toISOString()}>{formatDate(item.publishedAt)}</time><AgeNote date={item.publishedAt.toISOString()} />
        </p>
        {madeFrom && (
          <p className="mt-2 text-sm break-words">
            {madeFrom}{" "}
            {baseSlug
              ? <Link href={itemPath({ type: "model", slug: baseSlug })} className={`${textLink} -my-3 inline-block py-3`}>{baseName}</Link>
              : <a href={`https://huggingface.co/${item.baseModel}`} target="_blank" rel="noopener" className={`${textLink} -my-3 inline-block py-3`}>{baseName}</a>}
            {baseOwner !== item.orgOrAuthors[0] && <> by {baseOwner}. {baseOwner} did not make this version.</>}
          </p>
        )}
        {item.goneAt && (
          <p role="status" className={`${panel} mt-4 max-w-3xl p-4 text-sm`}>
            Its owner has removed this {info.label.toLowerCase()} or made it private, so the link below may not work. We noticed on {formatDate(item.goneAt)}.
          </p>
        )}
        <div className="mt-5 flex flex-wrap items-start gap-3">
          <a href={item.url} target="_blank" rel="noopener" className={primaryButton}>
            {info.open}<span className="sr-only"> (opens in a new tab)</span>
          </a>
          {item.githubRepo && (
            <a href={codeUrl(item.githubRepo)} target="_blank" rel="noopener" className={`${secondaryButton} gap-2`}>
              <Icon name="github" className="size-4.5" />Get the code<span className="sr-only"> (opens GitHub in a new tab)</span>
            </a>
          )}
          <SaveButton id={String(item._id)} title={item.title} wide />
          <ShareLink link={siteUrl(itemPath(item))} label="Share" share={{ title: item.title }} />
          {type !== "paper" && (
            <Link href={comparePath([item.slug], type)} rel="nofollow" prefetch={false} className={`${secondaryButton} gap-2`}>
              <Icon name="columns" className="size-4.5" />{type === "repo" ? "Compare growth" : "Compare"}
            </Link>
          )}
        </div>
      </header>

      <section aria-label="Summary" className={`${panel} mt-6 p-5 sm:p-6`}>
        {item.ai ? (
          <>
            <h2 className={sectionTitle}>In plain English</h2>
            <p className="mt-2 max-w-3xl leading-relaxed">{item.ai.summary}</p>
            <h3 className="mt-4 font-semibold">Why it matters</h3>
            <p className="mt-1 max-w-3xl leading-relaxed">{item.ai.whyItMatters}</p>
          </>
        ) : (
          <>
            <h2 className={sectionTitle}>About this {info.label.toLowerCase()}</h2>
            <p className="mt-2 max-w-3xl leading-relaxed break-words">{item.description || "The source gives no description."}</p>
            <p className="mt-3 text-sm text-muted-foreground">
              This text comes from the source. A plain-English summary has not been written yet.
            </p>
          </>
        )}
        {words.length > 0 && (
          <details className="mt-3 max-w-3xl text-sm">
            <summary className="w-fit cursor-pointer py-3 text-muted-foreground hover:text-foreground">Hard words, explained ({words.length})</summary>
            <dl className="grid gap-x-8 gap-y-3 pt-1 pb-2 sm:grid-cols-2">
              {words.map(({ word, meaning }) => (
                <div key={word}><dt className="font-semibold">{word}</dt><dd className="mt-0.5 leading-relaxed text-muted-foreground">{meaning}</dd></div>
              ))}
            </dl>
          </details>
        )}
        <TagList tags={[...item.aiTags]} className="mt-2" />
      </section>

      {type === "model" && <CanIRunIt params={item.params} />}
      {cost && <CostPanel cost={cost} />}

      <section aria-label="Popularity" className="mt-6">
        {/* On phones an odd number of boxes would leave a gap, so the first one gets a full row. */}
        <dl className="grid grid-cols-2 gap-3 max-sm:[&>:first-child:nth-last-child(odd)]:col-span-2 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
          {stats.map(([label, value]) => <Stat key={label} label={label} value={value} />)}
        </dl>
        <div className={`${panel} mt-3 p-5`}>
          {history.length > 1 ? (
            <GrowthChart points={history} type={type} metric={info.metric} />
          ) : (
            <p className="text-sm text-muted-foreground">The growth chart appears once there are two days of data.</p>
          )}
          {item.spotted && !framework && stars > item.spotted.stars && (
            <p className="mt-4 border-t border-border pt-4 text-sm">
              We first listed it on {formatDate(item.spotted.at)} with {formatNumber(item.spotted.stars)} {metricWord("repo", item.spotted.stars)}.
              {stars >= item.spotted.stars * SPOTTED.times && <> It has grown <strong className="font-semibold">{formatTimes(stars, item.spotted.stars)}</strong> since.</>}{" "}
              <Link href="/spotted" className={`${textLink} -my-3 inline-block py-3`}>See what we spotted early</Link>
            </p>
          )}
        </div>
      </section>

      <details className={`${panel} mt-6 p-5`}>
        <summary className="-my-3 cursor-pointer py-3 font-semibold">New to this? The basics, explained</summary>
        <dl className="mt-3 max-w-3xl space-y-4 text-sm leading-relaxed">
          {basics.map(([name, text]) => (
            <div key={name}>
              <dt className="font-semibold">{name}</dt>
              <dd className="mt-0.5 text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm"><GuideLink /></p>
      </details>

      {item.abstract && (
        <details className={`${panel} mt-6 p-5`}>
          <summary className="-my-3 cursor-pointer py-3 font-semibold">Abstract</summary>
          <p className="mt-3 max-w-3xl leading-relaxed break-words">{item.abstract}</p>
          <a href={item.url} target="_blank" rel="noopener" className={`${textLink} mt-1 inline-block py-3 text-sm`}>Read on arXiv</a>
        </details>
      )}

      {/* Papers have no README of their own. */}
      {type !== "paper" && <GetBadge type={type} slug={item.slug} />}

      {framework && users && users.items.length > 0 && (
        <section className="mt-10">
          <h2 className={`${sectionTitle} mb-3`}>New projects that mention {framework.name}</h2>
          <ItemGrid items={users.items} />
          {users.next && (
            <Link href={`/repos?framework=${framework.id}`} className={`${textLink} mt-3 inline-flex min-h-11 items-center text-sm`}>See all that mention {framework.name}</Link>
          )}
        </section>
      )}
      {related.linked.length > 0 && (
        <section className="mt-10">
          <h2 className={`${sectionTitle} mb-3`}>Linked {type === "paper" ? "models and code" : "paper, models and code"}</h2>
          <ItemGrid items={related.linked} />
        </section>
      )}
      {related.similar.length > 0 && (
        <section className="mt-10">
          <h2 className={`${sectionTitle} mb-3`}>Similar and trending</h2>
          <ItemGrid items={related.similar} />
        </section>
      )}
    </article>
  );
}

