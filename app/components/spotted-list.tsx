import Link from "next/link";
import { formatDate, formatNumber, formatOwners, formatTimes, itemPath } from "@/lib/display";
import type { SpottedCard } from "@/lib/queries";
import { panel } from "../ui";

/** Repos that grew after they were listed here: then, now and how many times over. */
export function SpottedList({ items }: { items: SpottedCard[] }) {
  return (
    <ol className={`${panel} px-4 sm:px-6`}>
      {items.map((item) => (
        <li key={item.id} className="flex gap-4 border-t border-border py-5 first:border-t-0 sm:gap-6">
          <p className="w-14 shrink-0 text-xl font-semibold text-tone-repo tabular-nums sm:w-20 sm:text-2xl">{formatTimes(item.metric, item.spotted.stars)}</p>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold break-words">
              <Link href={itemPath(item)} prefetch={false} className="-my-2.5 inline-block py-2.5 transition-colors duration-150 hover:text-link">{item.title}</Link>
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {item.owners.length > 0 && <>{formatOwners(item.owners)} · </>}Listed {formatDate(item.spotted.at)}{item.stack && <> · {item.stack}</>}
            </p>
            <p className="mt-1 text-sm">
              {formatNumber(item.spotted.stars)} stars then, <strong className="font-semibold">{formatNumber(item.metric)}</strong> now
            </p>
            <p className="mt-2 line-clamp-2 max-w-3xl text-sm leading-relaxed break-words text-muted-foreground">{item.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
