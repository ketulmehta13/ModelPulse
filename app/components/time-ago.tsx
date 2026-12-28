"use client";

import { useSyncExternalStore } from "react";
import { DAY_MS } from "@/lib/constants";
import { formatDate, timeAgo } from "@/lib/display";

const MINUTE = 60_000;
const everyMinute = (update: () => void) => {
  const timer = setInterval(update, MINUTE);
  return () => clearInterval(timer);
};
// Whole minutes, so nothing redraws until the text can change.
const currentMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE;

/** The visitor's clock, or null on the server and until the page is ready. */
export const useNow = () => useSyncExternalStore<number | null>(everyMinute, currentMinute, () => null);

/**
 * "3 hours ago", kept up to date. Pages are cached, so the server can't know the age:
 * it sends the date, and the browser replaces it.
 */
export function TimeAgo({ date }: { date: string }) {
  const now = useNow();
  const fresh = now !== null && now - Date.parse(date) < DAY_MS;
  return (
    <time dateTime={date} title={formatDate(date)} className={`whitespace-nowrap ${fresh ? "font-medium text-foreground" : ""}`}>
      {fresh && <span className="mr-1.5 inline-block size-1.5 rounded-full bg-glow align-middle" aria-hidden="true" />}
      {now === null ? formatDate(date) : timeAgo(date, now)}
    </time>
  );
}

/** " (3 hours ago)" to follow a date, or nothing once the date says it better. */
export function AgeNote({ date }: { date: string }) {
  const now = useNow();
  if (now === null) return null;
  const age = timeAgo(date, now);
  return age === formatDate(date) ? null : <> ({age})</>;
}
