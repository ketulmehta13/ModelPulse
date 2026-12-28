"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { nextVisit, parseVisit, visitText } from "@/lib/visit";

// When this visitor was here before lives in this browser only, as in lib/visit.ts.
const KEY = "visit";
const listeners = new Set<() => void>();
/** Unknown until this page has been recorded, so nothing shows the visit before last. */
let previous: number | null = null;

function record() {
  try {
    const visit = nextVisit(parseVisit(localStorage.getItem(KEY) ?? ""), Date.now());
    localStorage.setItem(KEY, visitText(visit));
    previous = visit.previous ?? null;
  } catch {
    // Storage can be blocked; everyone is then a first-time visitor.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** When the visitor was last here before this visit, or null. */
export const useLastVisit = () => useSyncExternalStore(subscribe, () => previous, () => null);

/** Notes every page that is opened, and coming back to a tab that was left open. */
export function VisitTracker() {
  const path = usePathname();
  useEffect(record, [path]);
  useEffect(() => {
    const onShow = () => { if (document.visibilityState === "visible") record(); };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, []);
  return null;
}
