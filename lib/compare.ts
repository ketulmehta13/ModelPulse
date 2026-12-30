import { first, type SearchParams } from "./filters";

export const MAX_COMPARED = 3;

/** Model slugs from the address: valid ones only, each once. */
export function parseCompared(value: SearchParams[string]): string[] {
  const slugs = (first(value) ?? "").split(",").filter((slug) => /^[a-z\d-]{1,100}$/.test(slug));
  return [...new Set(slugs)].slice(0, MAX_COMPARED);
}

export type ComparedType = "model" | "repo";
const PATH = { model: "/compare", repo: "/compare/repos" };
const PARAM = { model: "m", repo: "r" };

/** The address of a comparison. It holds everything the page needs, so any comparison can be shared. */
export function comparePath(slugs: string[], type: ComparedType = "model"): string {
  const unique = [...new Set(slugs)].slice(0, MAX_COMPARED);
  return PATH[type] + (unique.length ? `?${PARAM[type]}=${unique.join(",")}` : "");
}

/** The picture of a growth comparison, for sharing and downloading. */
export const compareImagePath = (slugs: string[]) => comparePath(slugs, "repo").replace("/repos?", "/repos/image?");

/** "A vs B vs C". Repos with the same name are told apart by their owner. */
export function versus(items: { title: string; sourceId: string }[]): string {
  return shortNames(items).join(" vs ");
}
export function shortNames(items: { title: string; sourceId: string }[]): string[] {
  return items.map(({ title, sourceId }) => (items.filter((other) => other.title === title).length > 1 ? sourceId : title));
}

/** Which value stands out, or -1 when there is nothing to choose between or the best is shared. */
export function standout(values: (number | undefined)[], better: "high" | "low"): number {
  const known = values.filter((value) => value !== undefined);
  if (known.length < 2) return -1;
  const best = better === "high" ? Math.max(...known) : Math.min(...known);
  return best > 0 && known.filter((value) => value === best).length === 1 ? values.indexOf(best) : -1;
}
