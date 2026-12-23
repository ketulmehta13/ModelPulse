"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Models, Papers and Repos are home page sections until they get their own pages (step 5).
const NAV = [
  { href: "/", label: "Home", className: "hidden sm:inline-flex" }, // the logo does this on phones
  { href: "/#model", label: "Models", className: "inline-flex" },
  { href: "/#paper", label: "Papers", className: "inline-flex" },
  { href: "/#repo", label: "Repos", className: "inline-flex" },
];

export function Nav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex gap-3 text-sm sm:gap-6">
      {NAV.map(({ href, label, className }) => {
        const active = href === pathname;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`${className} h-14 items-center border-y-2 border-t-transparent transition-colors duration-150 hover:text-foreground ${
              active ? "border-b-glow text-foreground" : "border-b-transparent text-muted-foreground"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
