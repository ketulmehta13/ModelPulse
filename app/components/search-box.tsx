"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type InputHTMLAttributes, type KeyboardEvent } from "react";
import type { ItemType } from "@/lib/constants";
import { formatCompact, itemPath, metricWord } from "@/lib/display";
import type { Suggestion } from "@/lib/queries";
import { field } from "../ui";
import { TypeBadge } from "./badges";

const TYPING_PAUSE_MS = 150;

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "name"> & {
  wrapperClass?: string;
  /** Suggest only items of this type. */
  only?: ItemType;
  /** For choosing one item instead of searching: which items to offer, and where a choice leads. */
  pick?: { type: ItemType; skip: string[]; href: (slug: string) => string };
};

/** The search field with matching items below it as you type. Without JavaScript it is a normal field. */
export function SearchBox({ wrapperClass = "", only, pick, ...input }: Props) {
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const type = pick?.type ?? only;
  const hrefOf = (item: Suggestion) => pick?.href(item.slug) ?? itemPath(item);
  const [found, setFound] = useState<{ query: string; items: Suggestion[] }>();

  useEffect(() => {
    if (query.length < 2) return;
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/suggest?q=${encodeURIComponent(query)}${type ? `&type=${type}` : ""}`, { signal: request.signal });
        if (!response.ok) throw new Error(`Suggestions failed: ${response.status}`);
        const items: Suggestion[] = await response.json();
        setFound({ query, items });
        setActive(-1);
      } catch {
        // Suggestions are an extra: the search itself still works without them.
        if (!request.signal.aborted) setFound(undefined);
      }
    }, TYPING_PAUSE_MS);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [query, type]);

  const items = (found?.items ?? []).filter((item) => !pick?.skip.includes(item.slug));
  // Earlier matches stay while the next ones load, so the list does not flicker.
  const shown = open && query.length > 1 && found !== undefined && (items.length > 0 || found.query === query);

  function update(value: string) {
    setQuery(value.trim());
    setActive(-1);
    setOpen(true);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return;
    if (!shown) {
      if (event.key === "ArrowDown") setOpen(true);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && items.length) {
      event.preventDefault();
      // -1 is the field itself, between the last item and the first.
      const places = items.length + 1;
      const next = ((active + 1 + (event.key === "ArrowDown" ? 1 : -1) + places) % places) - 1;
      setActive(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      // There is no search to fall back to when choosing, so Enter takes the first match.
      const chosen = items[active] ?? (pick && items[0]);
      if (!chosen) return;
      event.preventDefault();
      setOpen(false);
      router.push(hrefOf(chosen));
    }
  }

  return (
    <div
      className={`relative ${wrapperClass}`}
      onKeyDown={onKeyDown}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <input
        {...input}
        type="search"
        name="q"
        maxLength={80}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={listId}
        aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
        className={field}
        onChange={(event) => update(event.target.value)}
        onFocus={(event) => update(event.target.value)}
      />
      <p role="status" className="sr-only">{shown ? `${items.length} suggestions` : ""}</p>
      <div
        hidden={!shown}
        // Keeps the field focused, so the list is still there when the click lands.
        onMouseDown={(event) => event.preventDefault()}
        className="absolute inset-x-0 top-full z-20 mt-2 max-h-80 overflow-y-auto rounded-card border border-border bg-card p-1 text-card-foreground shadow-float"
      >
        <div id={listId} role="listbox" aria-label="Suggestions">
          {items.map((item, i) => (
            <Link
              key={item.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              tabIndex={-1}
              prefetch={false}
              href={hrefOf(item)}
              onClick={() => setOpen(false)}
              className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-1.5 text-sm hover:bg-muted ${i === active ? "bg-muted" : ""}`}
            >
              <span className="w-14 shrink-0"><TypeBadge type={item.type} /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{item.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{item.owner}</span>
              </span>
              <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">
                {formatCompact(item.metric)} {metricWord(item.type, item.metric)}
              </span>
            </Link>
          ))}
        </div>
        {items.length ? !pick && (
          <button className="min-h-11 w-full cursor-pointer rounded-lg px-3 text-left text-sm text-link hover:bg-muted">
            See all results for “{query}”
          </button>
        ) : (
          <p className="px-3 py-2.5 text-sm text-muted-foreground">Nothing found for “{query}”.</p>
        )}
      </div>
    </div>
  );
}
