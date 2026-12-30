import Link from "next/link";
import { formatCompact, metricWord } from "@/lib/display";
import { FRAMEWORK_GUIDES } from "@/lib/framework-guides";
import { frameworkPath, type Framework } from "@/lib/frameworks";
import type { CardData } from "@/lib/queries";
import { card } from "../ui";

/** Well-known frameworks side by side. `items` holds what ingest knows about each, by framework id. */
export function FrameworkCards({ frameworks, items }: { frameworks: Framework[]; items: Record<string, CardData> }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {frameworks.map((framework) => {
        const item = items[framework.id];
        return (
          <li key={framework.id} className={`${card} relative flex min-w-0 flex-col p-5`}>
            <h3 className="font-semibold break-words">
              <Link href={frameworkPath(framework.id)} prefetch={false} className="after:absolute after:inset-0 hover:text-link">{framework.name}</Link>
            </h3>
            {item && (
              <p className="mt-1 text-xs text-muted-foreground">
                {formatCompact(item.metric)} {metricWord("repo", item.metric)}
                {item.delta7d > 0 && <> · +{formatCompact(item.delta7d)} this week</>}
                {item.stack && <> · {item.stack}</>}
              </p>
            )}
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Choose it when {FRAMEWORK_GUIDES[framework.id]!.when}</p>
          </li>
        );
      })}
    </ul>
  );
}
