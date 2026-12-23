"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// Models, Papers and Repos are home page sections until they get their own pages (step 5).
const NAV = [
  { section: "", href: "/", label: "Home", className: "hidden sm:inline-flex" }, // the logo does this on phones
  { section: "model", href: "/#model", label: "Models", className: "inline-flex" },
  { section: "paper", href: "/#paper", label: "Papers", className: "inline-flex" },
  { section: "repo", href: "/#repo", label: "Repos", className: "inline-flex" },
];
const SECTIONS = NAV.map((item) => item.section).filter(Boolean);
const HEADER_LINE = 160; // px from the top; a section above this line is the one being read

/** The section at the top of the screen, or "" for the hero. */
function sectionInView(): string {
  const page = document.documentElement;
  if (window.scrollY > 0 && window.innerHeight + window.scrollY >= page.scrollHeight - 2) return SECTIONS.at(-1)!;
  return SECTIONS.findLast((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= HEADER_LINE) ?? "";
}

export function Nav() {
  const pathname = usePathname();
  const [section, setSection] = useState("");
  // A clicked item stays marked until the visitor scrolls, because a section
  // near the end of the page can't always reach the top of the screen.
  const clicked = useRef(false);

  useEffect(() => {
    if (pathname !== "/") return;
    const follow = () => {
      if (!clicked.current) setSection(sectionInView());
    };
    const release = () => {
      clicked.current = false;
    };
    const first = requestAnimationFrame(() => {
      const fromUrl = window.location.hash.slice(1);
      clicked.current = SECTIONS.includes(fromUrl);
      setSection(clicked.current ? fromUrl : sectionInView());
    });
    const releases = ["wheel", "touchmove", "keydown", "pointerdown"];
    window.addEventListener("scroll", follow, { passive: true });
    for (const name of releases) window.addEventListener(name, release, { passive: true });
    return () => {
      cancelAnimationFrame(first);
      window.removeEventListener("scroll", follow);
      for (const name of releases) window.removeEventListener(name, release);
    };
  }, [pathname]);

  return (
    <nav aria-label="Main" className="flex gap-3 text-sm sm:gap-6">
      {NAV.map((item) => {
        const active = pathname === "/" && item.section === section;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => {
              clicked.current = true;
              setSection(item.section);
            }}
            aria-current={active ? (item.section ? "location" : "page") : undefined}
            className={`${item.className} h-14 items-center border-y-2 border-t-transparent transition-colors duration-150 hover:text-foreground ${
              active ? "border-b-glow text-foreground" : "border-b-transparent text-muted-foreground"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
