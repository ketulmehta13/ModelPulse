import Link from "next/link";
import { formatCompact, formatOwners, itemPath, metricWord } from "@/lib/display";
import type { CardData } from "@/lib/queries";
import { card } from "../ui";
import { CodeBadge, TagList, TypeBadge } from "./badges";
import { NewToYou } from "./new-since";
import { SaveButton } from "./save-button";
import { TimeAgo } from "./time-ago";

function ItemCard({ item }: { item: CardData }) {
  return (
    <li className={`${card} relative flex flex-col p-5`}>
      <div className="flex items-center justify-between gap-3">
        <TypeBadge type={item.type} />
        <span className="ml-auto text-right text-xs text-muted-foreground">
          {/* When all of it came this week, one number says it. */}
          {item.delta7d > 0 && item.delta7d === item.metric ? (
            <>+{formatCompact(item.metric)} {metricWord(item.type, item.metric)} this week</>
          ) : (
            <>
              {formatCompact(item.metric)} {metricWord(item.type, item.metric)}
              {item.delta7d > 0 && <span title="Growth in the last 7 days"> · +{formatCompact(item.delta7d)} this week</span>}
            </>
          )}
        </span>
        <SaveButton id={item.id} title={item.title} />
      </div>
      <h3 className="mt-3 line-clamp-3 font-semibold break-words">
        {/* The link covers the whole card; the tags and the save button sit above it. */}
        <Link href={itemPath(item)} prefetch={false} className="after:absolute after:inset-0 after:rounded-card">
          {item.title}
        </Link>
      </h3>
      <p className="mt-2 flex gap-1.5 text-xs text-muted-foreground">
        {item.owners.length > 0 && <><span className="truncate">{formatOwners(item.owners)}</span><span aria-hidden="true">·</span></>}
        <TimeAgo date={item.publishedAt} />
        <NewToYou foundAt={item.foundAt} />
      </p>
      <p className="mt-3 mb-5 line-clamp-2 text-sm break-words text-muted-foreground">{item.text}</p>
      <div className="mt-auto flex flex-wrap items-end gap-2 lg:gap-1.5">
        {item.code && <CodeBadge />}
        <TagList tags={item.tags} max={item.code ? 2 : 3} className="relative" />
      </div>
    </li>
  );
}

export function ItemGrid({ items }: { items: CardData[] }) {
  return (
    <ul className="reveal grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => <ItemCard key={item.id} item={item} />)}
    </ul>
  );
}
