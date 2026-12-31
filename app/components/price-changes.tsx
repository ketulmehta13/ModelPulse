import Link from "next/link";
import { formatDate, itemPath } from "@/lib/display";
import { CHANGE_DAYS, formatUsd, percent, type PriceChange, type PriceList } from "@/lib/prices";
import { panel, sectionTitle } from "../ui";
import { GrowthChart } from "./growth-chart";

const SHOWN = 3;

function Change({ change: { name, maker, slug, before, after, share, points } }: { change: PriceChange }) {
  return (
    <li className="border-t border-border py-4 first:border-t-0 last:pb-0">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h4 className="font-semibold break-words">
            {slug ? <Link href={itemPath({ type: "model", slug })} prefetch={false} className="-my-2.5 inline-block py-2.5 hover:text-link">{name}</Link> : name}
          </h4>
          <p className="text-xs text-muted-foreground">{maker}</p>
        </div>
        <p className="shrink-0 text-lg font-semibold tabular-nums">{percent(share)}</p>
      </div>
      <p className="mt-1 text-sm tabular-nums">{formatUsd(before)} <span aria-hidden="true">→</span><span className="sr-only">to</span> {formatUsd(after)} for 1,000 answers</p>
      <details className="mt-1 text-sm">
        <summary className="w-fit cursor-pointer py-3 text-muted-foreground hover:text-foreground">Price chart<span className="sr-only"> of {name}</span></summary>
        <div className="pt-1 pb-2"><GrowthChart points={points} type="model" metric="Price of 1,000 answers" money /></div>
      </details>
    </li>
  );
}

function Changes({ title, none, changes }: { title: string; none: string; changes: PriceChange[] }) {
  const more = changes.slice(SHOWN);
  return (
    <div className={`${panel} min-w-0 self-start px-5 pt-5 pb-3 sm:px-6`}>
      <h3 className="font-semibold">{title}</h3>
      {changes.length ? <ul className="mt-1">{changes.slice(0, SHOWN).map((change) => <Change key={change.key} change={change} />)}</ul> : <p className="mt-2 text-sm text-muted-foreground">{none}</p>}
      {more.length > 0 && (
        <details className="border-t border-border">
          <summary className="w-fit cursor-pointer py-3 text-sm text-muted-foreground hover:text-foreground">Show {more.length} more</summary>
          <ul>{more.map((change) => <Change key={change.key} change={change} />)}</ul>
        </details>
      )}
    </div>
  );
}

/** Which models got cheaper or more expensive lately. One line of text while nothing has changed. */
export function PriceChanges({ changes, since }: Pick<PriceList, "changes" | "since">) {
  const cheaper = changes.filter(({ share }) => share < 0);
  const dearer = changes.filter(({ share }) => share > 0);
  return (
    <section id="changes" aria-labelledby="changes-title" className="mt-10 scroll-mt-28 lg:scroll-mt-20">
      <h2 id="changes-title" className={sectionTitle}>Price changes in the last {CHANGE_DAYS} days</h2>
      {changes.length ? (
        <>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <Changes title="Got cheaper" none="No model got cheaper." changes={cheaper} />
            <Changes title="Got more expensive" none="No model got more expensive." changes={dearer} />
          </div>
          {since && <p className="mt-3 text-sm text-muted-foreground">We check prices once a day and have recorded them since {formatDate(since)}. Changes under 1% are left out.</p>}
        </>
      ) : (
        <p className="mt-2 max-w-3xl text-muted-foreground">
          {since ? `No price has changed by 1% or more. We have recorded prices since ${formatDate(since)} and check them once a day.` : "We check prices once a day. Changes will appear here."}
        </p>
      )}
    </section>
  );
}
