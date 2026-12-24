"use server";

import { parseFilters } from "@/lib/filters";
import { getCards, listItems, type CardData, type CardPage } from "@/lib/queries";
import { parseIds, SAVED_BATCH } from "@/lib/saved";

/** Called from the browser, so the input is checked again here. */
export async function loadMoreItems(filters: unknown, cursor: unknown): Promise<CardPage> {
  return listItems(parseFilters(filters), typeof cursor === "string" ? cursor : undefined);
}

export async function loadSavedItems(ids: unknown): Promise<CardData[]> {
  return getCards(parseIds(ids).slice(0, SAVED_BATCH));
}
