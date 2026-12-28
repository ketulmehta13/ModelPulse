import { first, type SearchParams } from "./filters";

export const MAX_COMPARED = 3;

/** Model slugs from the address: valid ones only, each once. */
export function parseCompared(value: SearchParams[string]): string[] {
  const slugs = (first(value) ?? "").split(",").filter((slug) => /^[a-z\d-]{1,100}$/.test(slug));
  return [...new Set(slugs)].slice(0, MAX_COMPARED);
}

/** The address of a comparison. It holds everything the page needs, so any comparison can be shared. */
export function comparePath(slugs: string[]): string {
  const unique = [...new Set(slugs)].slice(0, MAX_COMPARED);
  return unique.length ? `/compare?m=${unique.join(",")}` : "/compare";
}

/** Which value stands out, or -1 when there is nothing to choose between or the best is shared. */
export function standout(values: (number | undefined)[], better: "high" | "low"): number {
  const known = values.filter((value) => value !== undefined);
  if (known.length < 2) return -1;
  const best = better === "high" ? Math.max(...known) : Math.min(...known);
  return best > 0 && known.filter((value) => value === best).length === 1 ? values.indexOf(best) : -1;
}
