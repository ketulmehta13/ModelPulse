import Link from "next/link";
import { cachedFrameworks } from "@/lib/cached";
import { formatCompact, metricWord } from "@/lib/display";
import type { SearchParams } from "@/lib/filters";
import { FRAMEWORK_GUIDES } from "@/lib/framework-guides";
import { FRAMEWORK_PAIRS, pairName, pairPath } from "@/lib/framework-pairs";
import { findFramework, frameworkPath } from "@/lib/frameworks";
import { pageMetadata } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import { findStack, parseAnswers, QUESTIONS } from "@/lib/stack-finder";
import { Breadcrumb } from "../components/breadcrumb";
import { ShareLink } from "../components/share-link";
import { card, pageTitle, panel, primaryButton, secondaryButton, sectionTitle } from "../ui";

type Props = { searchParams: Promise<SearchParams> };

export const metadata = pageMetadata({
  title: "AI Stack Finder: Which AI Tools Should You Use? | ModelPulse",
  description: "Answer four short questions and get the AI tools that fit your project: frameworks, a place to store data and a way to run the model.",
  path: "/stack",
});

export default async function StackPage({ searchParams }: Props) {
  const params = await searchParams;
  const answers = parseAnswers(params);
  const stack = answers && findStack(answers);
  const known = stack ? await cachedFrameworks() : {};
  const ids = stack?.picks.map(({ framework }) => framework) ?? [];
  // Comparisons that help with a doubt: a tool from the answer next to a well-known other one.
  const pairs = FRAMEWORK_PAIRS.filter((pair) => pair.ids.some((id) => ids.includes(id))).slice(0, 3);
  return (
    <div className="py-6 sm:py-8">
      <Breadcrumb steps={[["Stack finder", "/stack"]]} />
      <h1 className={`${pageTitle} mt-5`}>Which AI tools should I use?</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">Answer four questions and get a short list that fits together, with the reason for each.</p>

      {stack && answers && (
        <section aria-labelledby="result" className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="result" className={sectionTitle}>Your tools</h2>
            <ShareLink link={siteUrl(`/stack?${new URLSearchParams(answers)}`)} label="Share this list" share={{ title: "My AI tools" }} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {QUESTIONS.map(({ id, options }) => options.find((option) => option.id === answers[id])!.label).join(" · ")}
          </p>
          {stack.note && <p className="mt-3 max-w-3xl">{stack.note}</p>}
          <ol className="mt-4 grid gap-4 md:grid-cols-2">
            {stack.picks.map(({ framework: id, role, why }, index) => {
              const { name } = findFramework(id)!;
              const { install } = FRAMEWORK_GUIDES[id]!;
              const item = known[id];
              return (
                <li key={id} className={`${card} relative min-w-0 p-5`}>
                  <p className="text-sm text-muted-foreground">{index + 1}. {role}</p>
                  <h3 className="mt-1 text-lg font-semibold">
                    <Link href={frameworkPath(id)} className="after:absolute after:inset-0 hover:text-link">{name}</Link>
                  </h3>
                  {item && <p className="text-xs text-muted-foreground">{formatCompact(item.metric)} {metricWord("repo", item.metric)}</p>}
                  <p className="mt-2 text-sm leading-relaxed">{why}</p>
                  {install && <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-sm break-words"><span className="sr-only">Install: </span><code>{install}</code></p>}
                </li>
              );
            })}
          </ol>
          {(stack.links.length > 0 || pairs.length > 0) && (
            <>
              <h3 className="mt-6 font-semibold">Good to look at next</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {[...stack.links, ...pairs.map((pair) => ({ href: pairPath(pair), label: pairName(pair) }))].map(({ href, label }) => (
                  <li key={href} className="max-w-full"><Link href={href} prefetch={false} className={`${secondaryButton} py-2`}>{label}</Link></li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <form action="/stack" className={`${panel} mt-6 p-5 sm:p-6`}>
        {stack && <h2 className={`${sectionTitle} mb-4`}>Change your answers</h2>}
        <div className="grid gap-6 lg:grid-cols-2">
          {QUESTIONS.map(({ id, label, options }) => (
            <fieldset key={id} className="min-w-0">
              <legend className="font-semibold">{label}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {options.map((option) => (
                  <label key={option.id} className="inline-flex min-h-11 cursor-pointer items-center rounded-card border border-border px-4 text-sm transition-colors duration-150 hover:bg-muted has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
                    <input type="radio" name={id} value={option.id} required defaultChecked={params[id] === option.id} className="mr-2 size-4 accent-primary" />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <button className={`${primaryButton} mt-6 w-full sm:w-auto`}>Find my tools</button>
      </form>
      <p className="mt-4 max-w-3xl text-sm text-muted-foreground">
        The advice is written by hand and nobody can pay to be in it. There is rarely one right answer, so treat it as a good place to start.
      </p>
    </div>
  );
}
