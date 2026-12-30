import Link from "next/link";
import { cachedFrameworks } from "@/lib/cached";
import { GROUP_EXPLAINED } from "@/lib/framework-guides";
import { FRAMEWORK_GROUPS, FRAMEWORKS, frameworkPath, languagePath, LANGUAGES } from "@/lib/frameworks";
import { listJsonLd, pageMetadata } from "@/lib/seo";
import { Breadcrumb } from "../components/breadcrumb";
import { FrameworkCards } from "../components/framework-card";
import { JsonLd } from "../components/json-ld";
import { pageTitle, secondaryButton, sectionTitle } from "../ui";

export const revalidate = 3600;

const TITLE = "AI Frameworks Explained";
export const metadata = pageMetadata({
  title: `${TITLE} in Plain English | ModelPulse`,
  description: `What ${FRAMEWORKS.length} well-known AI frameworks do, when to choose each one, and how fast they are growing. From LangChain to PyTorch and Ollama.`,
  path: "/frameworks",
});

export default async function FrameworksPage() {
  const items = await cachedFrameworks();
  return (
    <div className="py-6 sm:py-8">
      <JsonLd data={listJsonLd(TITLE, "/frameworks", FRAMEWORKS.map(({ id, name }) => ({ name, path: frameworkPath(id) })))} />
      <Breadcrumb steps={[["Frameworks", "/frameworks"]]} />
      <h1 className={`${pageTitle} mt-5`}>{TITLE}</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">
        A framework is ready-made code that developers build on instead of starting from nothing. Pick what you want to do, then compare the choices.
      </p>
      {FRAMEWORK_GROUPS.map(({ id, name }) => (
        <section key={id} id={id} aria-labelledby={`${id}-title`} className="mt-10 scroll-mt-24">
          <h2 id={`${id}-title`} className={sectionTitle}>{name}</h2>
          <p className="mt-1 mb-4 text-sm text-muted-foreground">{GROUP_EXPLAINED[id]}</p>
          <FrameworkCards frameworks={FRAMEWORKS.filter((framework) => framework.group === id)} items={items} />
        </section>
      ))}
      <section aria-labelledby="languages-title" className="mt-10">
        <h2 id="languages-title" className={sectionTitle}>By programming language</h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">New and trending AI projects in the language you know.</p>
        <ul className="flex flex-wrap gap-2">
          {LANGUAGES.map(({ id, name }) => <li key={id}><Link href={languagePath(id)} prefetch={false} className={secondaryButton}>{name}</Link></li>)}
        </ul>
      </section>
    </div>
  );
}
