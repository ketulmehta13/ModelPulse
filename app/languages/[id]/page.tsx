import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cachedFrameworks, listPage } from "@/lib/cached";
import { itemPath } from "@/lib/display";
import { LANGUAGE_EXPLAINED } from "@/lib/framework-guides";
import { findLanguage, FRAMEWORKS, languagePath, LANGUAGES } from "@/lib/frameworks";
import { listJsonLd, pageMetadata } from "@/lib/seo";
import { Breadcrumb } from "../../components/breadcrumb";
import { FrameworkCards } from "../../components/framework-card";
import { ItemList } from "../../components/item-list";
import { JsonLd } from "../../components/json-ld";
import { pageTitle, sectionTitle, textLink } from "../../ui";

type Props = { params: Promise<{ id: string }> };

export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => LANGUAGES.map(({ id }) => ({ id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const language = findLanguage((await params).id);
  if (!language) return {};
  return pageMetadata({
    title: `Trending ${language.name} AI Projects on GitHub | ModelPulse`,
    description: `New open-source AI projects written in ${language.name}, ranked by how fast they gain stars. ${LANGUAGE_EXPLAINED[language.id]}`,
    path: languagePath(language.id),
  });
}

export default async function LanguagePage({ params }: Props) {
  const language = findLanguage((await params).id);
  if (!language) notFound();
  const { id, name } = language;
  const filters = { type: "repo", stack: id } as const;
  const [page, items] = await Promise.all([listPage(filters), cachedFrameworks()]);
  const frameworks = FRAMEWORKS.filter((framework) => items[framework.id]?.stack === name);
  const title = `Trending ${name} AI projects`;
  return (
    <div className="py-6 sm:py-8">
      <JsonLd data={listJsonLd(title, languagePath(id), page.items.map((item) => ({ name: item.title, path: itemPath(item) })))} />
      <Breadcrumb steps={[["Repos", "/repos"], [name, languagePath(id)]]} />
      <h1 className={`${pageTitle} mt-5`}>{title}</h1>
      <p className="mt-2 max-w-3xl leading-relaxed">{LANGUAGE_EXPLAINED[id]}</p>
      <p className="mt-2 text-sm text-muted-foreground">
        Open-source repos on GitHub, ranked by how fast they are gaining stars.{" "}
        <Link href={`/repos?stack=${id}`} prefetch={false} className={`${textLink} -my-3 inline-block py-3`}>Search and filter them</Link>
      </p>
      <section className="mt-6">
        {page.items.length === 0 && <p className="text-muted-foreground">Nothing here yet. Check back after the next update.</p>}
        <ItemList firstPage={page} filters={filters} path="/repos" />
      </section>
      {frameworks.length > 0 && (
        <section className="mt-10">
          <h2 className={`${sectionTitle} mb-4`}>Well-known frameworks written mostly in {name}</h2>
          <FrameworkCards frameworks={frameworks} items={items} />
        </section>
      )}
    </div>
  );
}
