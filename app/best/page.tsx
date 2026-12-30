import Link from "next/link";
import { BEST_LISTS, bestName, bestPath } from "@/lib/best";
import { listJsonLd, pageMetadata } from "@/lib/seo";
import { Breadcrumb } from "../components/breadcrumb";
import { JsonLd } from "../components/json-ld";
import { card, pageTitle, sectionTitle } from "../ui";

export const metadata = pageMetadata({
  title: "Best Open AI Models and Tools for Each Job | ModelPulse",
  description: "Find the most liked open AI models and tools for what you want to do: coding, a small laptop, images, speech, your documents and more.",
  path: "/best",
});

const GROUPS = [{ type: "model", name: "Models" }, { type: "repo", name: "Tools and projects" }] as const;

export default function BestIndexPage() {
  return (
    <div className="py-6 sm:py-8">
      <JsonLd data={listJsonLd("Best AI models and tools", "/best", BEST_LISTS.map((list) => ({ name: bestName(list), path: bestPath(list.id) })))} />
      <Breadcrumb steps={[["Best for", "/best"]]} />
      <h1 className={`${pageTitle} mt-5`}>Find the best AI for your job</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">Pick what you want to do. Each page shows what people like most right now, and how to choose.</p>
      {GROUPS.map(({ type, name }) => (
        <section key={type} className="mt-8">
          <h2 className={`${sectionTitle} mb-4`}>{name}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {BEST_LISTS.filter((list) => list.type === type).map((list) => (
              <li key={list.id} className={`${card} relative p-5`}>
                <h3 className="font-semibold"><Link href={bestPath(list.id)} className="after:absolute after:inset-0 hover:text-link">{bestName(list)}</Link></h3>
                <p className="mt-2 text-sm text-muted-foreground">{list.short}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
