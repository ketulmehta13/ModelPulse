import type { CardData } from "./queries";

/** What this browser remembers about saved items: each one's number when the visitor last looked, and which have jumped since. */
export interface Follow {
  /** When the numbers were last fetched. */
  checked: number;
  seen: Record<string, [metric: number, at: number]>;
  jumped: string[];
}
export const EMPTY: Follow = { checked: 0, seen: {}, jumped: [] };

/** Ask for new numbers at most this often: they change every two hours. */
export const CHECK_MS = 60 * 60_000;
/** A jump is a tenth more than when last seen, and enough that it isn't a handful of clicks. */
export const JUMP = { share: 0.1, least: 20 };

type Current = Pick<CardData, "id" | "metric">;

export function parseFollow(text: string): Follow {
  try {
    const { checked, seen, jumped } = JSON.parse(text) as Follow;
    const known = Object.entries(seen).filter(([, entry]) => Array.isArray(entry) && entry.every(Number.isFinite));
    return { checked: Number(checked) || 0, seen: Object.fromEntries(known), jumped: jumped.filter((id) => typeof id === "string") };
  } catch {
    return EMPTY;
  }
}

/** How much an item gained since it was last seen. */
export const gainOf = ({ seen }: Follow, { id, metric }: Current) => (seen[id] ? metric - seen[id][0] : 0);
export function isJump(follow: Follow, item: Current): boolean {
  const gain = gainOf(follow, item);
  return gain >= JUMP.least && gain >= (item.metric - gain) * JUMP.share;
}

/** After fetching new numbers. An item seen for the first time starts counting now, and removed ones are forgotten. */
export const afterCheck = (follow: Follow, items: Current[], now: number): Follow => ({
  checked: now,
  seen: Object.fromEntries(items.map(({ id, metric }) => [id, follow.seen[id] ?? [metric, now]])),
  jumped: items.filter((item) => isJump(follow, item)).map(({ id }) => id),
});

/** After the visitor looked at the list: everything counts from here again. */
export const afterLook = (items: Current[], now: number): Follow =>
  ({ checked: now, seen: Object.fromEntries(items.map(({ id, metric }) => [id, [metric, now]])), jumped: [] });

export const isDue = (follow: Follow, saved: string[], now: number) =>
  saved.length > 0 && (now - follow.checked >= CHECK_MS || saved.some((id) => !follow.seen[id]));
