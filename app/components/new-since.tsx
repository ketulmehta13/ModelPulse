"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { formatCompact, itemPath, metricWord, timeAgo, TYPE_INFO } from "@/lib/display";
import { withFilters } from "@/lib/address";
import type { CardData, News } from "@/lib/queries";
import { panel, secondaryButton, sectionTitle, textLink } from "../ui";
import { loadNews } from "./actions";
import { TypeBadge } from "./badges";
import { Icon } from "./icons";
import { useNow } from "./time-ago";
import { readSaved } from "./use-saved";
import { useTopics } from "./use-topics";
import { useLastVisit } from "./use-visit";

/** Marks a card found after the visitor was last here. */
export function NewToYou({ foundAt }: { foundAt: string }) {
  const last = useLastVisit();
  if (last === null || !(Date.parse(foundAt) > last)) return null;
  return <span className="ml-auto shrink-0 rounded-full bg-primary/10 px-2 font-medium text-link">New to you</span>;
}

type Loaded = { since: number; topics: string; news: News | null };
/** Kept while moving between pages, so going back to the home page doesn't load it again. */
let kept: Loaded | null = null;

/** What a returning visitor missed. First-time visitors see nothing. */
export function NewSince() {
  const since = useLastVisit();
  const topics = useTopics();
  const now = useNow();
  const heading = useId();
  const [loaded, setLoaded] = useState(kept);

  useEffect(() => {
    if (since === null || (kept?.since === since && kept.topics === topics)) return;
    let current = true;
    // It is an extra, so when it can't load the page simply goes without.
    loadNews(String(since), readSaved(), topics).catch(() => null).then((news) => {
      if (!current) return;
      kept = news && { since, topics, news };
      setLoaded({ since, topics, news });
    });
    return () => { current = false; };
  }, [since, topics]);

  if (since === null || now === null) return null;
  const box = `${panel} mb-12 p-4 sm:p-5`;
  if (loaded?.since !== since) return <div role="status" className={`${box} h-52 text-muted-foreground`}>Checking what&apos;s new…</div>;
  if (!loaded.news) return null;

  const { counts, top, saved } = loaded.news;
  const total = counts.reduce((sum, { count }) => sum + count, 0);
  const parts = counts.filter(({ count }) => count > 0)
    .map(({ type, count }) => `${count} ${TYPE_INFO[type][count === 1 ? "label" : "plural"].toLowerCase()}`);
  // After a change of topics the old number is left out until the new one arrives.
  const mine = topics && loaded.topics === topics ? loaded.news.inTopics : 0;
  return (
    <section aria-labelledby={heading} className={box}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-60">
          <h2 id={heading} className={sectionTitle}>{total || "Nothing"} new since your last visit</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {total > 0 && <>{parts.join(" · ")}. </>}
            {mine > 0 && <><Link href={withFilters("/trending", { since: String(since), topics })} prefetch={false} className={`${textLink} -my-3 py-3`}>{mine} in your topics</Link>. </>}
            You were here {timeAgo(since, now)}.
          </p>
        </div>
        {total > top.length && <Link href={withFilters("/trending", { since: String(since) })} prefetch={false} className={secondaryButton}>See all {total}</Link>}
      </div>
      {top.length > 0 && (
        <ul className="mt-4 grid gap-2 sm:grid-cols-3 sm:gap-3">
          {top.map((item) => (
            <li key={item.id} className="relative min-w-0 rounded-card border border-border p-3 transition-colors duration-150 hover:bg-muted">
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <TypeBadge type={item.type} />
                <Growth item={item} />
              </div>
              <Link href={itemPath(item)} prefetch={false} className="mt-2 line-clamp-2 text-sm font-semibold break-words after:absolute after:inset-0 after:rounded-card">
                {item.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {saved && (
        <p className="mt-4 flex gap-2 text-sm text-muted-foreground">
          <Icon name="bookmark" className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 break-words">
            Growing most in your saved list: <Link href={itemPath(saved)} prefetch={false} className={textLink}>{saved.title}</Link>, <Growth item={saved} />
          </span>
        </p>
      )}
    </section>
  );
}

function Growth({ item: { type, metric, delta7d } }: { item: CardData }) {
  return delta7d > 0
    ? <span>+{formatCompact(delta7d)} {metricWord(type, delta7d)} this week</span>
    : <span>{formatCompact(metric)} {metricWord(type, metric)}</span>;
}
