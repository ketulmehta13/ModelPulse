import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cachedFrameworks } from "@/lib/cached";
import { comparePath, MAX_COMPARED } from "@/lib/compare";
import { codeUrl, formatNumber, itemPath } from "@/lib/display";
import { pairsWith } from "@/lib/framework-pairs";
import { FRAMEWORK_GUIDES } from "@/lib/framework-guides";
import { findFramework, findGroup, FRAMEWORKS, frameworkPath, languagePath, LANGUAGES } from "@/lib/frameworks";
import { getHistory, listItems } from "@/lib/queries";
import { frameworkJsonLd, pageMetadata } from "@/lib/seo";
import { Breadcrumb } from "../../components/breadcrumb";
import { FrameworkCards } from "../../components/framework-card";
import { GrowthChart } from "../../components/growth-chart";
import { Icon } from "../../components/icons";
import { ItemGrid } from "../../components/item-card";
import { JsonLd } from "../../components/json-ld";
import { PairLinks } from "../../components/pair-links";
import { ShareLink } from "../../components/share-link";
import { chip, pageTitle, panel, primaryButton, secondaryButton, sectionTitle, textLink } from "../../ui";

type Props = { params: Promise<{ id: string }> };

// All pages are built with the site, then refreshed after each ingest and at most once an hour.
export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => FRAMEWORKS.map(({ id }) => ({ id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const framework = findFramework((await params).id);
  if (!framework) return {};
  return pageMetadata({
    title: `What Is ${framework.name}? Uses, Growth & New Projects | ModelPulse`,
    description: FRAMEWORK_GUIDES[framework.id]!.what,
    path: frameworkPath(framework.id),
  });
}

export default async function FrameworkPage({ params }: Props) {
  const framework = findFramework((await params).id);
  if (!framework) notFound();
  const { id, name, repo } = framework;
  const { what, when, docs, install } = FRAMEWORK_GUIDES[id]!;
  const items = await cachedFrameworks();
  const own = items[id];
  const [history, projects] = await Promise.all([own ? getHistory(own) : [], listItems({ type: "repo", framework: id }, undefined, 6)]);
  const group = findGroup(framework.group)!;
  const language = LANGUAGES.find((known) => known.name === own?.stack);
  const others = FRAMEWORKS.filter((other) => other.group === group.id && other.id !== id);
  const pairs = pairsWith(id);
  const rivals = others.filter((other) => items[other.id]).slice(0, MAX_COMPARED - 1);

  return (
    <article className="py-6 sm:py-8">
      <JsonLd data={frameworkJsonLd(framework, what)} />
      <Breadcrumb steps={[["Frameworks", "/frameworks"], [name, frameworkPath(id)]]} />
      <header className="mt-5">
        <div className="flex flex-wrap gap-2">
          {[{ label: group.name, href: `/frameworks#${group.id}` }, ...(language ? [{ label: language.name, href: languagePath(language.id) }] : [])].map(({ label, href }) => (
            <Link key={href} href={href} prefetch={false} className={`${chip} relative after:absolute after:-inset-x-1 after:-inset-y-2 hover:text-foreground`}>{label}</Link>
          ))}
        </div>
        <h1 className={`${pageTitle} mt-3`}>{name}</h1>
        <div className="mt-5 flex flex-wrap gap-3">
          <a href={docs} target="_blank" rel="noopener" className={primaryButton}>Read the docs<span className="sr-only"> (opens in a new tab)</span></a>
          <a href={codeUrl(repo)} target="_blank" rel="noopener" className={secondaryButton}>View on GitHub<span className="sr-only"> (opens in a new tab)</span></a>
        </div>
      </header>

      <section className={`${panel} mt-6 p-5 sm:p-6`}>
        <h2 className={sectionTitle}>What is {name}?</h2>
        <p className="mt-2 max-w-3xl leading-relaxed">{what}</p>
        <h3 className="mt-4 font-semibold">When to choose it</h3>
        <p className="mt-1 max-w-3xl leading-relaxed">Choose {name} when {when}</p>
        <h3 className="mt-4 font-semibold">How to start</h3>
        {install ? (
          <>
            <p className="mt-1 max-w-3xl leading-relaxed">Run this command, then follow the first steps in the docs.</p>
            <pre className="my-3 max-w-3xl rounded-lg bg-muted p-3 text-sm break-all whitespace-pre-wrap"><code>{install}</code></pre>
            <ShareLink link={install} label="Copy command" copiedLabel="Command copied" />
          </>
        ) : (
          <p className="mt-1 max-w-3xl leading-relaxed">Installing it depends on your computer. The docs show the steps for each system.</p>
        )}
      </section>

      {own && (
        <section className="mt-10">
          <h2 className={`${sectionTitle} mb-3`}>How fast is {name} growing?</h2>
          <div className={`${panel} p-5`}>
            <p>
              <strong className="font-semibold">{formatNumber(own.metric)}</strong> stars on GitHub
              {own.delta7d > 0 && <>, <strong className="font-semibold">{formatNumber(own.delta7d)}</strong> of them from the last 7 days</>}.
            </p>
            {history.length > 1 && <div className="mt-5"><GrowthChart points={history} type="repo" metric="Stars" /></div>}
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              {rivals.length > 0 && (
                <Link href={comparePath([own.slug, ...rivals.map((rival) => items[rival.id]!.slug)], "repo")} rel="nofollow" prefetch={false} className={`${secondaryButton} gap-2 py-2`}>
                  <Icon name="trendingUp" className="size-4.5 shrink-0" />Compare with {rivals.map((rival) => rival.name).join(" and ")}
                </Link>
              )}
              <Link href={itemPath(own)} className={`${textLink} inline-flex min-h-11 items-center text-sm`}>More about its repo</Link>
            </div>
          </div>
        </section>
      )}

      {projects.items.length > 0 && (
        <section className="mt-10">
          <h2 className={`${sectionTitle} mb-3`}>New projects that mention {name}</h2>
          <ItemGrid items={projects.items} />
          {projects.next && <Link href={`/repos?framework=${id}`} prefetch={false} className={`${textLink} mt-3 inline-flex min-h-11 items-center text-sm`}>See all that mention {name}</Link>}
        </section>
      )}

      <section className="mt-10">
        <h2 className={sectionTitle}>Alternatives to {name}</h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">Others in the same group: {group.name.replace(/^[A-Z](?=[a-z])/, (letter) => letter.toLowerCase())}.</p>
        <FrameworkCards frameworks={others} items={items} />
      </section>

      {pairs.length > 0 && (
        <section className="mt-10">
          <h2 className={`${sectionTitle} mb-3`}>{name} compared</h2>
          <PairLinks pairs={pairs} />
        </section>
      )}
    </article>
  );
}
