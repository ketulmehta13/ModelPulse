"use client";

import { useState, useTransition } from "react";
import { withFilters } from "@/lib/address";
import type { Filters } from "@/lib/filters";
import type { CardPage } from "@/lib/queries";
import { secondaryButton } from "../ui";
import { loadMoreItems } from "./actions";
import { ItemGrid } from "./item-card";

/** Give it a `key` that changes with the filters, so a new search starts fresh. */
export function ItemList({ firstPage, filters, path }: { firstPage: CardPage; filters: Filters; path: string }) {
  const [page, setPage] = useState(firstPage);
  const [failed, setFailed] = useState(false);
  const [loading, startLoading] = useTransition();

  function loadMore() {
    startLoading(async () => {
      try {
        const more = await loadMoreItems(filters, page.next);
        // Scores can change between two pages, so an item may come back.
        setPage((current) => {
          const seen = new Set(current.items.map((item) => item.id));
          return { items: [...current.items, ...more.items.filter((item) => !seen.has(item.id))], next: more.next };
        });
        setFailed(false);
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <>
      <h2 className="sr-only">Results</h2>
      <ItemGrid items={page.items} />
      <div className="mt-8 text-center" aria-live="polite">
        {failed && <p className="mb-3 text-sm text-muted-foreground">Could not load more. Please try again.</p>}
        {page.next && (
          // A real link, so it also works without JavaScript.
          <a
            href={withFilters(path, filters, page.next)}
            rel="nofollow"
            aria-disabled={loading}
            className={secondaryButton}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              if (!loading) loadMore();
            }}
          >
            {loading ? "Loading…" : "Load more"}
          </a>
        )}
      </div>
    </>
  );
}
