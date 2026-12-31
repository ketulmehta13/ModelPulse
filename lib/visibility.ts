import type { ItemStatus } from "./constants";

/** Hidden items have no page. Stale ones keep theirs. */
export function isVisible(item: { status: ItemStatus }): boolean {
  return item.status !== "hidden";
}

/** Search engines may index a page only once it has its own AI summary. */
export function isIndexable(item: { status: ItemStatus; goneAt?: Date | null; ai?: { summary?: string | null } | null }): boolean {
  return isVisible(item) && !item.goneAt && Boolean(item.ai?.summary?.trim());
}
