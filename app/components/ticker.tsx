"use client";

import Link from "next/link";
import { useState } from "react";
import { itemPath, TYPE_INFO } from "@/lib/display";
import type { CardData } from "@/lib/queries";
import { sectionTitle, textLink, TYPE_BADGE } from "../ui";
import { Icon } from "./icons";
import { TimeAgo } from "./time-ago";

function Row({ items, copy = false }: { items: CardData[]; copy?: boolean }) {
  return (
    <ul className={`flex shrink-0 ${copy ? "ticker-copy" : ""}`} aria-hidden={copy} inert={copy}>
      {items.map((item) => (
        <li key={item.id}>
          <Link href={itemPath(item)} prefetch={false} className="group flex min-h-14 items-center gap-3 pr-10 whitespace-nowrap">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${TYPE_BADGE[item.type]}`}>{TYPE_INFO[item.type].label}</span>
            <span className="max-w-64 truncate font-medium transition-colors duration-150 group-hover:text-link">{item.title}</span>
            <span className="text-sm text-muted-foreground"><TimeAgo date={item.publishedAt} /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The newest items, scrolling across the full width. Stops for the pointer, the keyboard and the button. */
export function Ticker({ items }: { items: CardData[] }) {
  const [paused, setPaused] = useState(false);
  return (
    <section aria-label="Just landed" className="relative isolate mb-12 py-4">
      {/* Only the band and the list are as wide as the window, so the heading lines up with the others. */}
      <div aria-hidden="true" className="absolute inset-y-0 left-1/2 -z-1 w-screen -translate-x-1/2 border-y border-border bg-card" />
      <div className="flex items-center gap-2">
        <h2 className={sectionTitle}>Just landed</h2>
        <button
          type="button"
          onClick={() => setPaused(!paused)}
          aria-label={paused ? "Play the moving list" : "Pause the moving list"}
          className="ticker-button grid size-11 cursor-pointer place-items-center text-muted-foreground transition-colors duration-150 hover:text-foreground"
        >
          <Icon name={paused ? "play" : "pause"} className="size-4" />
        </button>
        <Link href="/trending?sort=new" className={`${textLink} ml-auto py-3 text-sm`}>See all new</Link>
      </div>
      <div className="ticker mx-[calc(50%-50vw)]" data-paused={paused || undefined}>
        <div className="ticker-track">
          <Row items={items} />
          <Row items={items} copy />
        </div>
      </div>
    </section>
  );
}
