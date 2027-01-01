import Link from "next/link";
import { cachedPrices } from "@/lib/cached";
import { formatCompact, formatDate, formatNumber, itemPath } from "@/lib/display";
import type { SearchParams } from "@/lib/filters";
import { ANSWER, answersCost, CLOSE, filterPrices, formatUsd, highlights, parsePriceFilters, PRICE_SORTS, pricesPath, type PriceRow } from "@/lib/prices";
import { pageMetadata, questionsJsonLd } from "@/lib/seo";
import { Breadcrumb } from "../components/breadcrumb";
import { JsonLd } from "../components/json-ld";
import { PriceChanges } from "../components/price-changes";
import { chip, field, pageTitle, panel, primaryButton, secondaryButton, sectionTitle, textLink } from "../ui";

type Props = { searchParams: Promise<SearchParams> };

export const metadata = pageMetadata({
  title: "AI Model Prices and Test Scores Compared | ModelPulse",
  description: "What GPT, Claude, Gemini and open AI models cost, next to how people rate their answers. See which got cheaper, updated every day.",
  path: "/prices",
});

const SHOWN = 30;
const QUESTIONS: [string, string][] = [
  ["What is a token?", "A piece of a word. 1,000 tokens are about 750 English words. Services count the tokens you send (input) and the tokens the model writes (output), and output usually costs more."],
  ["What does the score mean?", `People see two answers side by side without knowing which model wrote them, and pick the better one. Models that win more often get a higher score. A gap of 10 or 20 points is hardly noticeable. With ${CLOSE} points between them, people still prefer the lower one in about 43 of 100 comparisons.`],
  ["Is an open model free?", "Downloading it is. Running it yourself needs a strong enough computer. The price shown here is for using it through a service instead."],
];

const linkOf = (row: PriceRow) => (row.slug ? { href: itemPath({ type: "model", slug: row.slug }) } : undefined);

function Highlight({ label, row, note }: { label: string; row: PriceRow; note: string }) {
  return (
    <li className={`${panel} p-5`}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg leading-snug font-semibold break-words">{row.name}</p>
      <p className="text-sm text-muted-foreground">By {row.maker}</p>
      <p className="mt-3 text-sm">Score {formatNumber(row.score!)} · {formatUsd(answersCost(row))} for 1,000 answers</p>
      <p className="mt-1 text-sm text-muted-foreground">{note}</p>
    </li>
  );
}

function Value({ label, children }: { label: string; children: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium tabular-nums">{children}</dd>
    </div>
  );
}

function Row({ row, coding }: { row: PriceRow; coding: boolean }) {
  const page = linkOf(row);
  const score = coding ? row.codingScore : row.score;
  return (
    <li className="border-t border-border py-4 first:border-t-0 lg:grid lg:grid-cols-[1fr_1.35fr] lg:items-center lg:gap-6">
      <div className="min-w-0">
        <h3 className="font-semibold break-words">
          {page ? <Link href={page.href} prefetch={false} className="-my-2.5 inline-block py-2.5 hover:text-link">{row.name}</Link> : row.name}
        </h3>
        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {row.maker} · {formatDate(row.releasedAt)}
          {row.open && <span className={chip}>Can be downloaded</span>}
        </p>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4 lg:mt-0">
        <Value label={coding ? "Coding score" : "Score"}>{score ? formatNumber(score) : "Not tested"}</Value>
        <Value label="1,000 answers">{formatUsd(answersCost(row))}</Value>
        <Value label="Input / output">{`${formatUsd(row.input)} / ${formatUsd(row.output)}`}</Value>
        <Value label="Longest input">{`${formatCompact(row.context)} tokens`}</Value>
      </dl>
    </li>
  );
}

export default async function PricesPage({ searchParams }: Props) {
  const filters = parsePriceFilters(await searchParams);
  const { rows, updatedAt, scoredAt, changes, since } = await cachedPrices();
  const found = filterPrices(rows, filters);
  const shown = filters.all ? found : found.slice(0, SHOWN);
  const top = highlights(rows);
  return (
    <div className="py-6 sm:py-8">
      <JsonLd data={questionsJsonLd(QUESTIONS)} />
      <Breadcrumb steps={[["Prices and scores", "/prices"]]} />
      <h1 className={`${pageTitle} mt-5`}>AI model prices and scores</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">What it costs to use a model through a service, next to how people rate its answers.</p>
      <Link href="/cost" className={`${secondaryButton} mt-4`}>Am I paying too much? Check my cost</Link>

      {top && (
        <ul className="mt-6 grid gap-3 md:grid-cols-3">
          <Highlight label="Highest score" row={top.best} note="People prefer its answers most often." />
          <Highlight label="Best value" row={top.value} note={`The cheapest within ${CLOSE} points of the highest score.`} />
          {top.open && <Highlight label="Best you can download" row={top.open} note="Open: run it yourself, or use it through a service." />}
        </ul>
      )}

      {rows.length > 0 && <PriceChanges changes={changes} since={since} />}

      <section id="list" className="mt-10 scroll-mt-28 lg:scroll-mt-20">
        <h2 className={sectionTitle}>All models</h2>
        <form action="/prices" role="search" className="mt-3 flex flex-wrap items-center gap-3">
          <input name="q" defaultValue={filters.q} key={filters.q} aria-label="Model or company" placeholder="Model or company" className={`${field} min-w-0 flex-1 basis-52 sm:max-w-sm`} />
          {filters.sort !== "score" && <input type="hidden" name="sort" value={filters.sort} />}
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" name="open" value="1" defaultChecked={filters.open} key={String(filters.open)} className="size-4.5 accent-primary" />Can be downloaded
          </label>
          <button className={primaryButton}>Show</button>
          {(filters.q || filters.open) && <Link href={pricesPath({ sort: filters.sort })} scroll={false} className={secondaryButton}>Clear</Link>}
        </form>
        <nav aria-label="Sort" className="mt-4 flex flex-wrap gap-2">
          {PRICE_SORTS.map(({ id, label }) => (
            <Link key={id} href={pricesPath({ ...filters, all: undefined, sort: id })} scroll={false} rel="nofollow" aria-current={filters.sort === id ? "true" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors duration-150 lg:min-h-9 ${filters.sort === id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"}`}>
              {label}
            </Link>
          ))}
        </nav>
        {shown.length ? (
          <ul className={`${panel} mt-4 px-4 sm:px-6`}>{shown.map((row) => <Row key={row.key} row={row} coding={filters.sort === "coding"} />)}</ul>
        ) : (
          <p role="status" className="mt-6 text-muted-foreground">{rows.length ? "No model matches. Try a shorter name." : "Prices appear after the next update."}</p>
        )}
        {found.length > shown.length && <Link href={pricesPath({ ...filters, all: true })} scroll={false} rel="nofollow" className={`${secondaryButton} mt-4`}>Show all {found.length}</Link>}
      </section>

      <section className="mt-10 max-w-3xl">
        <h2 className={sectionTitle}>What the numbers mean</h2>
        <dl className="mt-3 space-y-4 text-sm leading-relaxed">
          <div>
            <dt className="font-semibold">What are &quot;1,000 answers&quot;?</dt>
            <dd className="mt-0.5 text-muted-foreground">Our estimate for {formatNumber(ANSWER.count)} questions of about 230 words, each with an answer of about 380 words. Models that think before they answer write more, so they cost more than this. &quot;Input / output&quot; is the price of a million tokens.</dd>
          </div>
          {QUESTIONS.map(([question, answer]) => (
            <div key={question}><dt className="font-semibold">{question}</dt><dd className="mt-0.5 text-muted-foreground">{answer}</dd></div>
          ))}
        </dl>
        <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
          Prices: <a href="https://openrouter.ai/models" target="_blank" rel="noopener" className={textLink}>OpenRouter</a>{updatedAt && <>, {formatDate(updatedAt)}</>}. Buying directly from the maker can cost more or less.{" "}
          Scores: <a href="https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset" target="_blank" rel="noopener" className={textLink}>Arena leaderboard dataset</a>{scoredAt && <>, {formatDate(scoredAt)}</>}, used under{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener license" className={textLink}>CC BY 4.0</a>. We round them, match them to prices by name, and show the best setting that was tested. A model without a clear match says &quot;Not tested&quot;.
        </p>
      </section>
    </div>
  );
}
