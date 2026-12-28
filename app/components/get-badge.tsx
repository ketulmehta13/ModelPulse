import { badgeMarkdown, badgePath } from "@/lib/badge";
import type { ItemType } from "@/lib/constants";
import { panel } from "../ui";
import { ShareLink } from "./share-link";

/** For owners: a badge that shows the current rank and leads back to this page. */
export function GetBadge({ type, slug }: { type: ItemType; slug: string }) {
  const code = badgeMarkdown({ type, slug });
  return (
    <details className={`${panel} mt-6 p-5`}>
      <summary className="-my-3 cursor-pointer py-3 font-semibold">Is this your {type}? Get a badge</summary>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        Paste this code into your README. The badge updates by itself: it shows your place while you are in the top 100, and your growth otherwise.
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element -- an SVG has nothing for the image optimizer to do */}
      <img src={badgePath({ type, slug })} alt="Preview of the badge" height={28} loading="lazy" className="mt-4 h-7" />
      <pre className="my-4 max-w-3xl rounded-lg bg-muted p-3 text-xs break-all whitespace-pre-wrap"><code>{code}</code></pre>
      <ShareLink link={code} label="Copy code" copiedLabel="Code copied" />
    </details>
  );
}
