"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatNumber, itemPath, metricWord, timeAgo } from "@/lib/display";
import { gainOf, isJump, JUMP, type Follow } from "@/lib/follow";
import type { CardData } from "@/lib/queries";
import { VISIT_GAP_MS } from "@/lib/visit";
import { TypeBadge } from "../components/badges";
import { useNow } from "../components/time-ago";
import { markLooked, readFollow } from "../components/use-follow";
import { chip, panel, sectionTitle } from "../ui";

const SHOWN = 6;
/** Opening the list resets the counting. What it showed stays for a while, so that a look at an item and back doesn't lose it. */
let kept: { at: number; follow: Follow } | null = null;

/** What the saved items gained since the visitor last opened this page. */
export function SinceLook({ items }: { items: CardData[] }) {
  const [before] = useState(() => {
    const now = Date.now();
    if (!kept || now - kept.at > VISIT_GAP_MS) kept = { at: now, follow: readFollow() };
    return kept.follow;
  });
  const now = useNow();
  // Text, because the list is a new one on every draw.
  const numbers = JSON.stringify(items.map(({ id, metric }) => ({ id, metric })));
  useEffect(() => markLooked(JSON.parse(numbers)), [numbers]);

  const times = items.flatMap(({ id }) => before.seen[id]?.[1] ?? []);
  if (!times.length || now === null) {
    return <p className="mt-4 max-w-2xl text-sm text-muted-foreground">From now on we watch these for you. When one jumps, a red dot appears on the bookmark at the top.</p>;
  }
  const grown = items.map((item) => ({ item, gain: gainOf(before, item), jump: isJump(before, item) })).filter(({ gain }) => gain > 0)
    .sort((a, b) => Number(b.jump) - Number(a.jump) || b.gain - a.gain).slice(0, SHOWN);
  return (
    <section aria-labelledby="since-look" className={`${panel} mt-6 p-4 sm:p-5`}>
      <h2 id="since-look" className={sectionTitle}>Since you last looked</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {grown.length ? "You last looked" : "Nothing grew. You last looked"} {timeAgo(Math.min(...times), now)}. A jump is {JUMP.share * 100}% or more.
      </p>
      {grown.length > 0 && (
        <ul className="mt-2">
          {grown.map(({ item, gain, jump }) => (
            <li key={item.id} className="relative flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border py-3 text-sm first:border-t-0">
              <TypeBadge type={item.type} />
              <Link href={itemPath(item)} prefetch={false} className="min-w-0 flex-1 font-medium break-words after:absolute after:inset-0 hover:text-link">{item.title}</Link>
              {jump && <span className={`${chip} text-foreground`}><span className="mr-1.5 size-1.5 rounded-full bg-glow" aria-hidden="true" />Jumped</span>}
              <span className="tabular-nums">+{formatNumber(gain)} {metricWord(item.type, gain)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
