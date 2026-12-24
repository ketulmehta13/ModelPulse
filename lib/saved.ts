/** Item ids from a stored list, a link or the browser: valid ones only, each once. */
export function parseIds(source: unknown): string[] {
  const list = typeof source === "string" ? source.split(",") : Array.isArray(source) ? source : [];
  return [...new Set(list.filter((id): id is string => typeof id === "string" && /^[a-f\d]{24}$/.test(id)))];
}

/** The most items one request may ask for. Longer lists are loaded in parts. */
export const SAVED_BATCH = 100;

/** The ids sit after the #, which browsers never send to the server. */
export const savedLink = (origin: string, ids: string[]) => `${origin}/saved#${ids.join(",")}`;
