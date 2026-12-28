"use server";

import { parseFilters } from "@/lib/filters";
import { getCards, getNews, listItems, type CardData, type CardPage, type News } from "@/lib/queries";
import { parseIds, SAVED_BATCH } from "@/lib/saved";

/** Called from the browser, so the input is checked again here. */
export async function loadMoreItems(filters: unknown, cursor: unknown): Promise<CardPage> {
  return listItems(parseFilters(filters), typeof cursor === "string" ? cursor : undefined);
}

export async function loadSavedItems(ids: unknown): Promise<CardData[]> {
  return getCards(parseIds(ids).slice(0, SAVED_BATCH));
}

/** What was found since a time in milliseconds, or null for anything else. */
export async function loadNews(since: unknown, savedIds: unknown): Promise<News | null> {
  const filters = parseFilters({ since });
  return filters.since ? getNews(filters.since, parseIds(savedIds).slice(0, SAVED_BATCH)) : null;
}
