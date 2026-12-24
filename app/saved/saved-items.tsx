"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CardData } from "@/lib/queries";
import { parseIds, SAVED_BATCH, savedLink } from "@/lib/saved";
import { loadSavedItems } from "../components/actions";
import { ItemGrid } from "../components/item-card";
import { addSaved, removeSaved, useSaved } from "../components/use-saved";
import { field, panel, primaryButton, secondaryButton } from "../ui";

const onHashChange = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};
/** What follows the # in the address, or null until the browser has taken over the page. */
const useHash = () => useSyncExternalStore(onHashChange, () => location.hash.slice(1), () => null);

/** Without ids in the address, the page shows this browser's own list. */
const openOwn = () => { location.hash = ""; };

const items = (count: number) => `${count} ${count === 1 ? "item" : "items"}`;

/** This browser's list, or the list in a link that someone opened. */
export function SavedItems() {
  const saved = useSaved();
  const hash = useHash();
  if (hash === null) {
    return (
      <>
        <p role="status" className="mt-2 text-muted-foreground">Loading your list…</p>
        <noscript><p className="mt-2">Saving items needs JavaScript.</p></noscript>
      </>
    );
  }

  const shared = parseIds(hash);
  if (shared.length) return <SharedList key={hash} shared={shared} saved={saved} />;
  return <OwnList key="own" saved={saved} />;
}

function OwnList({ saved }: { saved: string[] }) {
  const { cards, gone, loading, failed, retry } = useCards(saved);
  if (!saved.length && !cards.length) {
    return (
      <div className={`${panel} mt-6 p-6 text-center`}>
        <p className="font-semibold">Nothing saved yet</p>
        <p className="mt-1 mb-4 text-muted-foreground">Tap the bookmark on any model, paper or repo to keep it here. No sign-up needed.</p>
        <Link href="/trending" className={primaryButton}>Browse trending</Link>
      </div>
    );
  }
  return (
    <>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        {items(saved.length)}, kept in this browser only. Copy your list link to open them on another device or to keep a backup.
      </p>
      {saved.length > 0 && <CopyLink ids={saved} />}
      {gone.length > 0 && (
        <p className="mt-4 text-sm text-muted-foreground">
          {items(gone.length)} no longer on ModelPulse.{" "}
          <button type="button" onClick={() => removeSaved(gone)} className="cursor-pointer py-3 text-link hover:underline">Remove from my list</button>
        </p>
      )}
      <Cards cards={cards} loading={loading} failed={failed} retry={retry} />
    </>
  );
}

function SharedList({ shared, saved }: { shared: string[]; saved: string[] }) {
  const { cards, loading, failed, retry } = useCards(shared);
  const fresh = cards.filter((card) => !saved.includes(card.id)).map((card) => card.id);
  return (
    <>
      <div className={`${panel} mt-6 flex flex-wrap items-center gap-3 p-4`}>
        <p className="min-w-0 flex-1 basis-60">
          {loading || failed || fresh.length ? "This list came from a link. Add it to keep it in this browser." : "Everything in this link is in your list."}
        </p>
        {fresh.length > 0 && (
          <button type="button" className={primaryButton} onClick={() => { addSaved(fresh); openOwn(); }}>Add {items(fresh.length)} to my list</button>
        )}
        <button type="button" className={secondaryButton} onClick={openOwn}>Open my list</button>
      </div>
      <Cards cards={cards} loading={loading} failed={failed} retry={retry} />
    </>
  );
}

function CopyLink({ ids }: { ids: string[] }) {
  const [result, setResult] = useState<{ link: string; copied: boolean }>();
  const link = savedLink(location.origin, ids);
  // Goes back to its first state when the list changes, because the old link is then out of date.
  const current = result?.link === link ? result : undefined;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setResult({ link, copied: true });
    } catch {
      setResult({ link, copied: false });
    }
  }

  return (
    <div className="mt-4" aria-live="polite">
      <button type="button" onClick={copy} className={secondaryButton}>{current?.copied ? "Link copied" : "Copy my list link"}</button>
      {current && !current.copied && (
        <label className="mt-3 block max-w-2xl text-sm">
          Your browser blocked copying. Copy the link from here:
          <input readOnly value={link} onFocus={(event) => event.target.select()} className={`${field} mt-1`} />
        </label>
      )}
    </div>
  );
}

function Cards({ cards, loading, failed, retry }: { cards: CardData[]; loading: boolean; failed: boolean; retry: () => void }) {
  return (
    <div className="mt-6">
      <h2 className="sr-only">Items</h2>
      <ItemGrid items={cards} />
      <div role="status" className="mt-4 text-muted-foreground">
        {failed ? (
          <>Could not load everything. <button type="button" onClick={retry} className="cursor-pointer py-3 text-link hover:underline">Try again</button></>
        ) : loading && "Loading…"}
      </div>
    </div>
  );
}

/**
 * Loads cards for the ids and keeps every card it has loaded, so an item removed
 * by mistake stays on screen and can be saved again.
 */
function useCards(ids: string[]) {
  const [found, setFound] = useState<ReadonlyMap<string, CardData | null>>(new Map());
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const asked = useRef(new Set<string>());

  useEffect(() => {
    const missing = ids.filter((id) => !asked.current.has(id));
    missing.forEach((id) => asked.current.add(id));
    for (let start = 0; start < missing.length; start += SAVED_BATCH) {
      const part = missing.slice(start, start + SAVED_BATCH);
      loadSavedItems(part).then(
        (cards) => {
          const byId = new Map(cards.map((card) => [card.id, card]));
          setFound((current) => new Map([...current, ...part.map((id) => [id, byId.get(id) ?? null] as const)]));
        },
        () => {
          part.forEach((id) => asked.current.delete(id));
          setFailed(true);
        },
      );
    }
  }, [ids, attempt]);

  return {
    cards: [...found.values()].filter((card) => card !== null),
    gone: ids.filter((id) => found.get(id) === null),
    loading: ids.some((id) => !found.has(id)),
    failed,
    retry: () => {
      setFailed(false);
      setAttempt((count) => count + 1);
    },
  };
}
