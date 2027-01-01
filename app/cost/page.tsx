import type { Metadata } from "next";
import Link from "next/link";
import { cachedPrices } from "@/lib/cached";
import { costImagePath, costPath, DEFAULT_ANSWERS, examples, findCheaper, JOBS, modelGroups, parseCost, SAME, type CostQuestion, type CostResult, type Option } from "@/lib/cost";
import { formatDate, formatNumber, itemPath } from "@/lib/display";
import type { SearchParams } from "@/lib/filters";
import { CLOSE, formatUsd, percent } from "@/lib/prices";
import { pageMetadata, questionsJsonLd } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import { Breadcrumb } from "../components/breadcrumb";
import { JsonLd } from "../components/json-ld";
import { ShareLink } from "../components/share-link";
import { card, field, pageTitle, panel, primaryButton, secondaryButton, sectionTitle, textLink } from "../ui";

type Props = { searchParams: Promise<SearchParams> };

const headline = (result: CostResult) => `Save ${formatUsd(result.options[0]!.saving)} a month on AI`;

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const question = parseCost(await searchParams);
  const result = question.model ? findCheaper((await cachedPrices()).rows, question) : null;
  const best = result?.options[0];
  const metadata = pageMetadata({
    title: best ? `${headline(result)} | ModelPulse` : "AI Cost Calculator: Are You Paying Too Much? | ModelPulse",
    description: best
      ? `${best.row.name} instead of ${result.row.name}: ${formatUsd(best.cost)} instead of ${formatUsd(result.cost)} for ${formatNumber(question.answers)} answers. Check your own AI model.`
      : "Pick the AI model you use and how much you use it. See what it costs a month, and cheaper models that people rate about as high.",
    path: "/cost",
    indexable: !question.model,
    image: best ? costImagePath(result.row.key, question.answers, question.job) : undefined,
  });
  // Facebook and LinkedIn read this address instead of the shared one, and would show the general picture.
  return best ? { ...metadata, openGraph: { ...metadata.openGraph, url: siteUrl(costPath(result.row.key, question.answers, question.job)) } } : metadata;
}

const QUESTIONS: [string, string][] = [
  ["Does this work for ChatGPT Plus and other monthly plans?", "No. A monthly plan costs the same however much you use it. This page is for apps, tools and API keys where you pay for what you use."],
  ["Will I save exactly this much?", "No, it is an estimate. Your questions and answers can be longer or shorter, and models that think before they answer write more, so they cost more than shown. Try the cheaper model on a few of your own tasks before you switch."],
  ["How do you know a model is about as good?", `People compare two answers without knowing which model wrote them, and pick the better one. Models that win more often get a higher score. We call ${SAME} points a small gap, and never suggest a model more than ${CLOSE} points lower. A score is an average, so a model can still be worse at your task.`],
  ["Is ModelPulse paid for these suggestions?", "No. Nobody can pay to appear here. The list comes only from prices and scores."],
];

const KIND: Record<Option["kind"], string> = { same: "Cheapest with a similar or higher score", cheapest: "Cheapest with a somewhat lower score", maker: "From the same company" };

function points(gap: number): string {
  if (!gap) return "the same score";
  return `${formatNumber(Math.abs(gap))} ${Math.abs(gap) === 1 ? "point" : "points"} ${gap > 0 ? "higher" : "lower"}`;
}

function Suggestion({ option, result }: { option: Option; result: CostResult }) {
  const { row, kind, cost, saving, share, score } = option;
  return (
    <li className={`${panel} min-w-0 p-5`}>
      <p className="text-sm text-muted-foreground">{KIND[kind]}</p>
      <h3 className="mt-1 text-lg leading-snug font-semibold break-words">
        {row.slug ? <Link href={itemPath({ type: "model", slug: row.slug })} prefetch={false} className="-my-2 inline-block py-2 hover:text-link">{row.name}</Link> : row.name}
      </h3>
      <p className="text-sm text-muted-foreground">By {row.maker}</p>
      <p className="mt-3 text-2xl font-bold tabular-nums">{formatUsd(cost)} <span className="text-sm font-normal text-muted-foreground">a month</span></p>
      <p className="mt-1 text-sm">You save {formatUsd(saving)} ({percent(-share)})</p>
      <p className="mt-1 text-sm text-muted-foreground">Score {formatNumber(score)}, {points(score - result.score)}{row.open && " · Can be downloaded"}</p>
    </li>
  );
}

const SHARE = [
  { name: "X", href: (url: string, text: string) => `https://x.com/intent/post?${new URLSearchParams({ text, url })}` },
  { name: "LinkedIn", href: (url: string) => `https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams({ url })}` },
  { name: "Reddit", href: (url: string, text: string) => `https://www.reddit.com/submit?${new URLSearchParams({ url, title: text })}` },
];

function Result({ result, question: { answers, job } }: { result: CostResult; question: CostQuestion }) {
  const { row, cost, score, options } = result;
  const best = options[0];
  const link = siteUrl(costPath(row.key, answers, job));
  return (
    <section id="result" aria-labelledby="result-title" className="mt-6 scroll-mt-28 lg:scroll-mt-20">
      <div className={`${panel} p-5 sm:p-6`}>
        <h2 id="result-title" className="text-2xl font-bold tracking-tight break-words sm:text-3xl">
          {best ? `You could save ${formatUsd(best.saving)} a month` : "You already pay a good price"}
        </h2>
        <p className="mt-2 max-w-3xl leading-relaxed">
          {row.name} costs about <strong className="tabular-nums">{formatUsd(cost)} a month</strong> for {formatNumber(answers)} {answers === 1 ? "answer" : "answers"}.{" "}
          {best ? `${best.row.name} costs about ${formatUsd(best.cost)}. Over a year, that saves ${formatUsd(best.saving * 12)}.` : `We found no model that is at least 10% cheaper and scores within ${CLOSE} points.`}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{job.label} · {job.score === "codingScore" ? "Coding score" : "Score"} {formatNumber(score)}</p>
        {best && <p className="mt-1 text-sm text-muted-foreground">This is an estimate from prices and scores. Try the cheaper model on a few of your own tasks before you switch.</p>}
        {best && (
          <div className="mt-4 flex flex-wrap items-start gap-2">
            <ShareLink link={link} label="Share this result" share={{ title: headline(result) }} />
            {SHARE.map(({ name, href }) => (
              <a key={name} href={href(link, `${row.name} or ${best.row.name}? ${formatUsd(cost)} or ${formatUsd(best.cost)} a month for ${formatNumber(answers)} answers.`)}
                target="_blank" rel="noopener nofollow" aria-label={`Share on ${name}`} className={secondaryButton}>{name}</a>
            ))}
          </div>
        )}
      </div>
      {options.length > 0 && <ul aria-label="Cheaper models" className="mt-3 grid gap-3 md:grid-cols-3">{options.map((option) => <Suggestion key={option.row.key} option={option} result={result} />)}</ul>}
    </section>
  );
}

export default async function CostPage({ searchParams }: Props) {
  const question = parseCost(await searchParams);
  const { rows, updatedAt, scoredAt } = await cachedPrices();
  const result = question.model ? findCheaper(rows, question) : null;
  const shown = examples(rows);
  return (
    <div className="py-6 sm:py-8">
      <JsonLd data={questionsJsonLd(QUESTIONS)} />
      <Breadcrumb steps={[["Cost checker", "/cost"]]} />
      <h1 className={`${pageTitle} mt-5`}>Am I paying too much for AI?</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">Pick the model your app or tool uses. See what it costs a month, and cheaper ones that people rate about as high.</p>

      {result && <Result result={result} question={question} />}
      {question.model && !result && <p role="status" className={`${panel} mt-6 p-5`}>We have no price and score for that model. Choose one from the list.</p>}

      <form action="/cost" className={`${panel} mt-6 p-5 sm:p-6`}>
        {result && <h2 className={`${sectionTitle} mb-4`}>Check another</h2>}
        <div className="grid gap-5 md:grid-cols-2">
          <label className="block min-w-0">
            <span className="font-semibold">Which model do you use?</span>
            <select name="m" required defaultValue={result?.row.key ?? ""} key={result?.row.key} className={`${field} mt-2`}>
              <option value="" disabled>Choose a model</option>
              {modelGroups(rows).map(({ maker, rows: models }) => (
                <optgroup key={maker} label={maker}>{models.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}</optgroup>
              ))}
            </select>
            <span className="mt-1.5 block text-sm text-muted-foreground">Only models that people have rated are listed.</span>
          </label>
          <label className="block min-w-0">
            <span className="font-semibold">How many answers a month?</span>
            <input name="n" type="number" inputMode="numeric" min={1} max={1_000_000_000} required defaultValue={question.answers} key={question.answers} className={`${field} mt-2`} />
            <span className="mt-1.5 block text-sm text-muted-foreground">Just you: about 1,000. A small app: {formatNumber(DEFAULT_ANSWERS)}. A busy app: 100,000.</span>
          </label>
        </div>
        <fieldset className="mt-5 min-w-0">
          <legend className="font-semibold">What for?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {JOBS.map(({ id, label }) => (
              <label key={id} className="inline-flex min-h-11 cursor-pointer items-center rounded-card border border-border px-4 text-sm transition-colors duration-150 hover:bg-muted has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
                <input type="radio" name="for" value={id} defaultChecked={question.job.id === id} key={question.job.id} className="mr-2 size-4 accent-primary" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <button className={`${primaryButton} mt-6 w-full sm:w-auto`}>Check my cost</button>
      </form>

      {shown.length > 0 && (
        <section className="mt-10">
          <h2 className={sectionTitle}>Well-known models and a cheaper one</h2>
          <p className="mt-1 text-sm text-muted-foreground">The cheaper one scores about as high, or higher. Costs are for {formatNumber(DEFAULT_ANSWERS)} chat answers a month.</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map(({ row, option }) => (
              <li key={row.key} className={`${card} relative min-w-0 p-5`}>
                <h3 className="font-semibold break-words">
                  <Link href={`${costPath(row.key)}#result`} rel="nofollow" prefetch={false} className="after:absolute after:inset-0 hover:text-link">{row.name}</Link>
                </h3>
                <p className="mt-1 text-sm tabular-nums">{formatUsd(option.cost / (1 - option.share))} a month</p>
                <p className="mt-3 text-sm break-words text-muted-foreground">{option.row.name}: {formatUsd(option.cost)} ({percent(-option.share)})</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10 max-w-3xl">
        <h2 className={sectionTitle}>Good to know</h2>
        <dl className="mt-3 space-y-4 text-sm leading-relaxed">
          {QUESTIONS.map(([title, answer]) => (
            <div key={title}><dt className="font-semibold">{title}</dt><dd className="mt-0.5 text-muted-foreground">{answer}</dd></div>
          ))}
          <div>
            <dt className="font-semibold">What do you count as one answer?</dt>
            <dd className="mt-0.5 text-muted-foreground">{JOBS.map(({ label, text }) => `${label}: ${text}.`).join(" ")}</dd>
          </div>
        </dl>
        <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
          Prices: <a href="https://openrouter.ai/models" target="_blank" rel="noopener" className={textLink}>OpenRouter</a>{updatedAt && <>, {formatDate(updatedAt)}</>}. Buying directly from the maker can cost more or less.{" "}
          Scores: <a href="https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset" target="_blank" rel="noopener" className={textLink}>Arena leaderboard dataset</a>{scoredAt && <>, {formatDate(scoredAt)}</>}, rounded, used under{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener license" className={textLink}>CC BY 4.0</a>.{" "}
          <Link href="/prices" className={textLink}>See all prices and scores</Link>
        </p>
      </section>
    </div>
  );
}
