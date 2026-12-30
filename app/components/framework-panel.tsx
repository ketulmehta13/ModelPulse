import Link from "next/link";
import { formatCompact, metricWord } from "@/lib/display";
import { frameworkPath, type Framework } from "@/lib/frameworks";
import type { CardData } from "@/lib/queries";
import { panel, secondaryButton } from "../ui";

/** A well-known framework, above the list of repos that name it. */
export function FrameworkPanel({ framework: { id, name }, item }: { framework: Framework; item: CardData }) {
  return (
    <section aria-label={`About ${name}`} className={`${panel} mb-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8`}>
      <div className="min-w-0">
        <h2 className="font-semibold">{name}</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {formatCompact(item.metric)} {metricWord(item.type, item.metric)}
          {item.delta7d > 0 && <> · +{formatCompact(item.delta7d)} this week</>}
          {item.stack && <> · {item.stack}</>}
        </p>
        <p className="mt-2 line-clamp-3 max-w-3xl text-sm break-words text-muted-foreground">{item.text}</p>
      </div>
      <Link href={frameworkPath(id)} className={`${secondaryButton} shrink-0`}>Read about {name}</Link>
    </section>
  );
}
