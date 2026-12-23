import { DAY_MS } from "./constants";

/** Weeks follow ISO 8601: Monday to Sunday (UTC), and week 1 holds the year's first Thursday. */
export function weekOf(date: Date): string {
  const day = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const thursday = new Date(day + (4 - (date.getUTCDay() || 7)) * DAY_MS);
  const year = thursday.getUTCFullYear();
  const week = Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / DAY_MS / 7) + 1;
  return `${year}-${String(week).padStart(2, "0")}`;
}

/** The Monday and Sunday of a week written as "2026-52", or null if there is no such week. */
export function weekDays(week: string): { monday: Date; sunday: Date } | null {
  const match = /^(20\d\d)-(\d\d)$/.exec(week);
  if (!match) return null;
  // 4 January is always in week 1.
  const jan4 = new Date(Date.UTC(Number(match[1]), 0, 4));
  const monday = new Date(jan4.getTime() + ((Number(match[2]) - 1) * 7 + 1 - (jan4.getUTCDay() || 7)) * DAY_MS);
  return weekOf(monday) === week ? { monday, sunday: new Date(monday.getTime() + 6 * DAY_MS) } : null;
}

export const weekPath = (week: string) => `/weekly/${week}`;
