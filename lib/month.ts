/** Months are written "2026-12" and are in UTC. */
export const monthOf = (date: Date) => date.toISOString().slice(0, 7);
export const monthPath = (month: string) => `/monthly/${month}`;

/** The first moment of a month and of the next one, or null if there is no such month. */
export function monthRange(month: string): { start: Date; end: Date } | null {
  const match = /^(20\d\d)-(0[1-9]|1[0-2])$/.exec(month);
  if (!match) return null;
  const [year, index] = [Number(match[1]), Number(match[2]) - 1];
  return { start: new Date(Date.UTC(year, index, 1)), end: new Date(Date.UTC(year, index + 1, 1)) };
}

const name = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" });
/** "December 2026" */
export const monthName = (month: string) => name.format(monthRange(month)?.start);
