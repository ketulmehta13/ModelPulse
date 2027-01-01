import Link from "next/link";
import { formatNumber } from "@/lib/display";
import { costPath } from "@/lib/cost";
import { answersCost, formatUsd } from "@/lib/prices";
import type { ModelCost } from "@/lib/queries";
import { panel, sectionTitle, textLink } from "../ui";
import { GrowthChart } from "./growth-chart";

/** What a model costs through a service, on its own page. */
export function CostPanel({ cost }: { cost: ModelCost }) {
  return (
    <section aria-labelledby="cost-title" className={`${panel} mt-6 p-5 sm:p-6`}>
      <h2 id="cost-title" className={sectionTitle}>Use it without a strong computer</h2>
      <p className="mt-2 max-w-3xl leading-relaxed">
        Online services run this model for you, for about {formatUsd(answersCost(cost))} per 1,000 answers.
        {cost.score !== undefined && <> People gave its answers a score of {formatNumber(cost.score)}.</>}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{formatUsd(cost.input)} for a million tokens in, {formatUsd(cost.output)} for a million out.</p>
      {cost.points.length > 1 && <div className="mt-5 mb-2 max-w-2xl"><GrowthChart points={cost.points} type="model" metric="Price of 1,000 answers" money /></div>}
      <p className="-mb-3 flex flex-wrap gap-x-6 text-sm">
        <Link href="/prices" className={`${textLink} py-3`}>Compare with other models</Link>
        {cost.score !== undefined && <Link href={costPath(cost.key)} rel="nofollow" prefetch={false} className={`${textLink} py-3`}>What would I pay a month?</Link>}
      </p>
    </section>
  );
}
