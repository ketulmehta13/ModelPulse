import { cachedSpotted } from "@/lib/cached";
import { formatNumber, itemPath } from "@/lib/display";
import { SPOTTED } from "@/lib/constants";
import { listJsonLd, pageMetadata } from "@/lib/seo";
import { Breadcrumb } from "../components/breadcrumb";
import { JsonLd } from "../components/json-ld";
import { SpottedList } from "../components/spotted-list";
import { pageTitle, panel, sectionTitle } from "../ui";

export const revalidate = 3600;

export const metadata = pageMetadata({
  title: "Spotted Early: AI Repos Listed Before They Took Off | ModelPulse",
  description: "Open-source AI projects that ModelPulse listed while they were small, how many stars they had then, and how far they have grown since.",
  path: "/spotted",
});

const small = formatNumber(SPOTTED.below);

export default async function SpottedPage() {
  const { items, tracked, doubled } = await cachedSpotted();
  return (
    <div className="py-6 sm:py-8">
      <JsonLd data={listJsonLd("Spotted early", "/spotted", items.map((item) => ({ name: item.title, path: itemPath(item) })))} />
      <Breadcrumb steps={[["Spotted early", "/spotted"]]} />
      <h1 className={`${pageTitle} mt-5`}>Spotted early</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">Projects we listed while they were still small, and how far they have grown since.</p>

      {tracked > 0 && (
        <section aria-label="Our record" className={`${panel} mt-6 p-5 sm:p-6`}>
          <p className="max-w-3xl sm:text-lg">
            <strong className="font-semibold">{formatNumber(doubled)} of {formatNumber(tracked)}</strong> small repos have at least doubled their stars since we listed them.
          </p>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            This counts every repo we first listed with under {small} stars at least {SPOTTED.afterDays} days ago, including those that stopped growing.
          </p>
        </section>
      )}

      <section className="mt-8">
        <h2 className={`${sectionTitle} mb-3`}>Biggest climbs</h2>
        {items.length ? <SpottedList items={items} /> : <p className="text-muted-foreground">Nothing here yet. Check back after the next update.</p>}
      </section>

      <section className="mt-10 max-w-3xl">
        <h2 className={sectionTitle}>How we count</h2>
        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
          <li>We save a repo&apos;s stars on the day we first list it. That number never changes afterwards.</li>
          <li>A repo appears above when it had under {small} stars then, has at least {formatNumber(SPOTTED.now)} now, and has doubled or more.</li>
          <li>Well-known frameworks are left out, because we added those by hand.</li>
          <li>Stars show attention, not quality, and some projects gain them in unnatural ways. Look at the code before you rely on it.</li>
        </ul>
      </section>
    </div>
  );
}
