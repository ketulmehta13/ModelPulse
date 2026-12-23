"use server";

import { parseFilters } from "@/lib/filters";
import { listItems, type CardPage } from "@/lib/queries";

/** Called from the browser, so the input is checked again here. */
export async function loadMoreItems(filters: unknown, cursor: unknown): Promise<CardPage> {
  return listItems(parseFilters(filters), typeof cursor === "string" ? cursor : undefined);
}
