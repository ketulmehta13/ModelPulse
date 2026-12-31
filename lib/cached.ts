import { unstable_cache } from "next/cache";
import type { Filters } from "./filters";
import { getBest, getFrameworkCard, getFrameworks, getLicenses, getMentions, getPrices, getSearchWords, getSpotted, getTagCounts, listItems, type CardPage } from "./queries";

// Ingest clears these through /api/revalidate; the hour is the fallback.
const HOUR = { revalidate: 3600 };

export const cachedLicenses = unstable_cache(getLicenses, ["licenses"], HOUR);
export const cachedTagCounts = unstable_cache(getTagCounts, ["tag-counts"], HOUR);

export const cachedSearchWords = unstable_cache(getSearchWords, ["search-words"], HOUR);

export const cachedFrameworkCard = unstable_cache(getFrameworkCard, ["framework-card"], HOUR);
export const cachedSpotted = unstable_cache(getSpotted, ["spotted"], HOUR);
export const cachedBest = unstable_cache(getBest, ["best"], HOUR);
export const cachedPrices = unstable_cache(getPrices, ["prices-and-changes"], HOUR);
export const cachedMentions = unstable_cache(getMentions, ["mentions"], HOUR);
export const cachedFrameworks = unstable_cache(getFrameworks, ["frameworks"], HOUR);

const cachedFirstPage = unstable_cache((filters: Filters) => listItems(filters), ["first-page"], HOUR);

/**
 * The first page of a list comes from the cache. Searches, licenses, computers, visits, sets of topics and later pages have
 * endless variations that are rarely repeated, so those always ask the database.
 */
export function listPage(filters: Filters, cursor?: string): Promise<CardPage> {
  if (cursor || filters.q || filters.license || filters.fits || filters.since || filters.topics) return listItems(filters, cursor);
  // One key for the same filters, whatever their order in the address.
  const { type, tag, open, code, window, stack, framework, sort } = filters;
  return cachedFirstPage({ type, tag, open, code, window, stack, framework, sort });
}
