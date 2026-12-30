"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * A button in the header that opens a panel below the whole header. Works without JavaScript.
 * With it, the panel also closes on Escape, on a tap elsewhere, and when another page opens.
 */
export function HeaderPanel({ button, buttonClass, label, className = "", children }: {
  button: ReactNode; buttonClass: string; label?: string; className?: string; children: ReactNode;
}) {
  const pathname = usePathname();
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = () => ref.current?.removeAttribute("open");
    const isOutside = (target: EventTarget | null) => target instanceof Node && !ref.current?.contains(target);
    const onPointer = (event: Event) => { if (isOutside(event.target)) close(); };
    const onKey = (event: KeyboardEvent) => {
      // The suggestions below a search field close first.
      if (event.key !== "Escape" || event.defaultPrevented || !ref.current?.open) return;
      close();
      ref.current.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("focusin", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("focusin", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    // A new page gets a new, closed panel.
    <details key={pathname} ref={ref} className="group" onToggle={(event) => { if (event.currentTarget.open) event.currentTarget.querySelector<HTMLElement>("[data-focus] input")?.focus(); }}>
      <summary aria-label={label} title={label} className={`cursor-pointer list-none [&::-webkit-details-marker]:hidden ${buttonClass}`}>{button}</summary>
      <div
        onClick={(event) => { if ((event.target as Element).closest("a")) ref.current?.removeAttribute("open"); }}
        className={`absolute inset-x-0 top-full border-y border-border bg-card text-card-foreground shadow-float ${className}`}
      >
        {children}
      </div>
    </details>
  );
}
