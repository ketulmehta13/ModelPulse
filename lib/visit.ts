/** After this long away, coming back counts as a new visit. */
export const VISIT_GAP_MS = 30 * 60_000;

/** Times in milliseconds. `previous` is missing until someone comes back for the first time. */
export interface Visit {
  previous?: number;
  latest: number;
}

const time = (text: string | undefined) => (text && /^\d{12,13}$/.test(text) ? Number(text) : undefined);

/** Reads "previous,latest" as kept in the browser. */
export function parseVisit(stored: string): Visit | null {
  const [previous, latest] = stored.split(",").map(time);
  return latest ? { previous, latest } : null;
}

export const visitText = ({ previous, latest }: Visit) => `${previous ?? ""},${latest}`;

/** The visit after a page is opened. Pages opened soon after each other belong to one visit. */
export function nextVisit(visit: Visit | null, now: number): Visit {
  if (!visit) return { latest: now };
  return { previous: now - visit.latest >= VISIT_GAP_MS ? visit.latest : visit.previous, latest: now };
}
