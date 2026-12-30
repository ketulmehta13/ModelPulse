import Link from "next/link";
import type { ReactNode } from "react";
import { AI_TAGS, ITEM_TYPES, LEVELS } from "@/lib/constants";
import { tagLabel, tagPath, TYPE_INFO } from "@/lib/display";
import { LEVEL_EXPLAINED, METRIC_EXPLAINED, TAG_EXPLAINED, TERMS, TYPE_EXPLAINED } from "@/lib/explain";
import { breadcrumbs, pageMetadata } from "@/lib/seo";
import { TypeBadge } from "../components/badges";
import { JsonLd } from "../components/json-ld";
import { PulseLine } from "../components/pulse-line";
import { card, pageTitle, panel, sectionTitle, textLink } from "../ui";

export const metadata = pageMetadata({
  title: "AI for Beginners: Models, Papers & Key Terms | ModelPulse",
  description: "New to AI? Learn what models, papers and repos are, what each topic covers, and what terms like parameters, tokens and open weights mean.",
  path: "/guide",
});

function Definitions({ entries }: { entries: { name: ReactNode; text: string }[] }) {
  return (
    <dl className="mt-4 grid gap-x-10 gap-y-5 md:grid-cols-2">
      {entries.map(({ name, text }, i) => (
        <div key={i} className="border-t border-border pt-4">
          <dt className="font-semibold">{name}</dt>
          <dd className="mt-1 text-sm text-muted-foreground">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function GuidePage() {
  return (
    <div className="leading-relaxed">
      <JsonLd data={breadcrumbs(["Guide", "/guide"])} />
      <header className="hero-glow pt-10 sm:pt-14">
        <h1 className={pageTitle}>New to AI? Start here.</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground sm:text-lg">
          Everything you need to read this site with confidence: what you are looking at, what the numbers mean, and the
          words that keep coming up.
        </p>
        <PulseLine className="my-6" />
      </header>

      <h2 className={sectionTitle}>The three things we track</h2>
      <ul className="mt-4 grid gap-4 md:grid-cols-3">
        {ITEM_TYPES.map((type) => (
          <li key={type} className={`${card} flex flex-col p-5`}>
            <div><TypeBadge type={type} /></div>
            <p className="mt-3">{TYPE_EXPLAINED[type].what}</p>
            <p className="mt-3 mb-3 text-sm text-muted-foreground">{TYPE_EXPLAINED[type].use}</p>
            <Link href={TYPE_INFO[type].path} className={`${textLink} mt-auto inline-flex min-h-11 items-center self-start text-sm`}>
              Browse {TYPE_INFO[type].plural.toLowerCase()}
            </Link>
          </li>
        ))}
      </ul>

      <section className={`${panel} mt-12 p-5 sm:p-7`}>
        <h2 className={sectionTitle}>How to read the numbers</h2>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          Trending lists are ordered by recent growth, so something small and new can rank above something famous.
        </p>
        <Definitions
          entries={[
            ...ITEM_TYPES.map((type) => ({ name: `${TYPE_INFO[type].metric} on ${TYPE_INFO[type].plural.toLowerCase()}`, text: METRIC_EXPLAINED[type] })),
            { name: "Reading level", text: LEVELS.map((level) => `${tagCase(level)}: ${LEVEL_EXPLAINED[level]}`).join(" ") },
          ]}
        />
      </section>

      <section id="topics" className="mt-12 scroll-mt-24">
        <h2 className={sectionTitle}>Topics, explained</h2>
        <Definitions
          entries={AI_TAGS.map((tag) => ({
            name: <Link href={tagPath(tag)} prefetch={false} className={`${textLink} -my-2.5 inline-block py-2.5`}>{tagLabel(tag)}</Link>,
            text: TAG_EXPLAINED[tag],
          }))}
        />
      </section>

      <section className="mt-12">
        <h2 className={sectionTitle}>Words you will see a lot</h2>
        <Definitions entries={TERMS.map(({ term, text }) => ({ name: term, text }))} />
      </section>
    </div>
  );
}

function tagCase(word: string) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
