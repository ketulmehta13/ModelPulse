"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { AI_TAGS, type AiTag } from "@/lib/constants";
import { tagLabel } from "@/lib/display";
import { parseTopics, withFilters } from "@/lib/address";
import type { CardData } from "@/lib/queries";
import { panel, primaryButton, secondaryButton, sectionTitle, textLink } from "../ui";
import { loadForYou } from "./actions";
import { Icon } from "./icons";
import { ItemGrid } from "./item-card";
import { toggleTopic, useTopics } from "./use-topics";

/** Follows a topic from its own page. */
export function FollowButton({ topic }: { topic: AiTag }) {
  const following = parseTopics(useTopics()).includes(topic);
  return (
    <button
      type="button"
      title={following ? "Remove from your topics" : "Show more of this on your home page"}
      onClick={() => toggleTopic(topic)}
      className={`${secondaryButton} shrink-0 gap-2`}
    >
      <Icon name={following ? "check" : "plus"} className={`size-4 ${following ? "text-link" : ""}`} />
      {following ? "Following" : "Follow"}<span className="sr-only"> {tagLabel(topic)}</span>
    </button>
  );
}

const inlineButton = `${textLink} -my-3 cursor-pointer py-3`;

/** The topics a visitor follows and what is trending in them. Everyone else sees one line that offers it. */
export function YourTopics({ used }: { used: AiTag[] }) {
  const topics = useTopics();
  const [editing, setEditing] = useState(false);
  const followed = parseTopics(topics);
  return (
    <>
      {editing ? (
        <Picker options={AI_TAGS.filter((tag) => used.includes(tag) || followed.includes(tag))} followed={followed} done={() => setEditing(false)} />
      ) : !topics && (
        <p className="mb-10 text-sm text-muted-foreground">
          Here for something specific?{" "}
          <button type="button" onClick={() => setEditing(true)} className={inlineButton}>Choose your topics</button>
        </p>
      )}
      {topics && <ForYou topics={topics} edit={editing ? undefined : () => setEditing(true)} />}
    </>
  );
}

function Picker({ options, followed, done }: { options: AiTag[]; followed: AiTag[]; done: () => void }) {
  const heading = useId();
  return (
    <section aria-labelledby={heading} className={`${panel} mb-10 p-4 sm:p-5`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id={heading} className={sectionTitle}>Your topics</h2>
          <p className="mt-1 text-sm text-muted-foreground">Tap what you care about. Kept in this browser, no sign-up needed.</p>
        </div>
        {/* Opening the picker removes the button that was pressed, so the keyboard continues here. */}
        <button type="button" autoFocus onClick={done} className={`${primaryButton} shrink-0`}>Done</button>
      </div>
      <ul className="mt-4 flex flex-wrap gap-2">
        {options.map((tag) => {
          const on = followed.includes(tag);
          return (
            <li key={tag}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggleTopic(tag)}
                className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors duration-150 lg:min-h-9 ${
                  on ? "border-primary bg-primary/10 font-medium text-link" : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon name={on ? "check" : "plus"} className="size-3.5" />
                {tagLabel(tag)}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

type Loaded = { topics: string; items: CardData[] };
/** Kept while moving between pages, so going back to the home page finds it as it was. */
let kept: Loaded | null = null;

function ForYou({ topics, edit }: { topics: string; edit?: () => void }) {
  const [loaded, setLoaded] = useState(kept);
  const [failed, setFailed] = useState("");
  const heading = useId();

  useEffect(() => {
    if (kept?.topics === topics) return;
    let current = true;
    loadForYou(topics).then(
      (items) => {
        if (!current) return;
        kept = { topics, items };
        setLoaded(kept);
      },
      () => { if (current) setFailed(topics); },
    );
    return () => { current = false; };
  }, [topics]);

  // The last cards stay while others load, so nothing jumps while choosing.
  const waiting = loaded?.topics !== topics && kept?.topics !== topics;
  const items = (waiting ? loaded : kept)?.items;
  return (
    <section aria-labelledby={heading} aria-busy={waiting} className="mb-12">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id={heading} className={sectionTitle}>For you</h2>
        <Link href={withFilters("/trending", { topics })} prefetch={false} className={`${textLink} -my-3 shrink-0 py-3 text-sm`}>
          See all<span className="sr-only"> in your topics</span>
        </Link>
      </div>
      <p className="mb-4 text-sm text-muted-foreground">
        Trending in {parseTopics(topics).map(tagLabel).join(", ")}.{" "}
        {edit && <button type="button" onClick={edit} className={inlineButton}>Edit<span className="sr-only"> your topics</span></button>}
      </p>
      {waiting && failed === topics ? (
        <p role="status" className="text-muted-foreground">Could not load your topics. Please refresh the page to try again.</p>
      ) : !items ? (
        <div role="status" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <span className="sr-only">Loading…</span>
          {Array.from({ length: 6 }, (_, i) => <div key={i} className={`${panel} h-60`} />)}
        </div>
      ) : items.length ? <ItemGrid items={items} /> : <p className="text-muted-foreground">Nothing in these topics yet.</p>}
    </section>
  );
}
