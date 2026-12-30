import { FRAMEWORK_PAIRS, pairFrameworks, pairName, pairPath } from "@/lib/framework-pairs";
import { FRAMEWORK_GROUPS } from "@/lib/frameworks";
import { listJsonLd, pageMetadata } from "@/lib/seo";
import { Breadcrumb } from "../../components/breadcrumb";
import { CompareTabs } from "../../components/compare-table";
import { JsonLd } from "../../components/json-ld";
import { PairLinks } from "../../components/pair-links";
import { pageTitle, sectionTitle } from "../../ui";

const TITLE = "AI Frameworks Compared";
export const metadata = pageMetadata({
  title: `${TITLE}: LangChain vs LlamaIndex & More | ModelPulse`,
  description: `${FRAMEWORK_PAIRS.length} popular AI frameworks compared in plain English: which one to choose, how they differ and which is growing faster on GitHub.`,
  path: "/compare/frameworks",
});

export default function CompareFrameworksPage() {
  return (
    <div className="py-6 sm:py-8">
      <JsonLd data={listJsonLd(TITLE, "/compare/frameworks", FRAMEWORK_PAIRS.map((pair) => ({ name: pairName(pair), path: pairPath(pair) })))} />
      <Breadcrumb steps={[["Compare", "/compare"], ["Frameworks", "/compare/frameworks"]]} />
      <h1 className={`${pageTitle} mt-5`}>{TITLE}</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">Can&apos;t decide between two? Each page gives a short answer first, then the differences and which one is growing faster.</p>
      <CompareTabs type="framework" />
      {FRAMEWORK_GROUPS.map(({ id, name }) => {
        // A pair from two groups is listed under its first framework.
        const pairs = FRAMEWORK_PAIRS.filter((pair) => pairFrameworks(pair)[0].group === id);
        return pairs.length > 0 && (
          <section key={id} className="mt-10">
            <h2 className={`${sectionTitle} mb-4`}>{name}</h2>
            <PairLinks pairs={pairs} />
          </section>
        );
      })}
    </div>
  );
}
