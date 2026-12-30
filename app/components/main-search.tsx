"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";

type Place = "in view" | "passed" | undefined;
let place: Place;
const listeners = new Set<() => void>();

function report(next: Place) {
  place = next;
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Where the page's own search box is. Undefined when the page has none, or before it is known. */
export const useMainSearch = (): Place => useSyncExternalStore(subscribe, () => place, () => undefined);

/** Goes around a page's own search box, so the header does not offer a second one next to it. */
export function MainSearch({ children, className }: { children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The header covers the top of the page, so what is under it counts as out of view.
    const observer = new IntersectionObserver(([entry]) => report(entry!.isIntersecting ? "in view" : "passed"), { rootMargin: "-56px 0px 0px" });
    observer.observe(box.current!);
    return () => {
      observer.disconnect();
      report(undefined);
    };
  }, []);
  return <div ref={box} className={className}>{children}</div>;
}
