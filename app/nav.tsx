"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/trending", label: "Trending" },
  { href: "/models", label: "Models" },
  { href: "/papers", label: "Papers" },
  { href: "/repos", label: "Repos" },
  { href: "/about", label: "About" },
];

export function Nav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="order-last flex w-full justify-between gap-1 text-sm font-medium max-[359px]:text-xs sm:order-none sm:w-auto sm:justify-start sm:gap-6">
      {NAV.map(({ href, label }) => {
        const exact = pathname === href;
        const active = exact || (href !== "/" && pathname.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            aria-current={exact ? "page" : active ? "true" : undefined}
            className={`inline-flex h-11 items-center border-y-2 border-t-transparent transition-colors duration-150 hover:text-foreground sm:h-14 ${
              active ? "border-b-glow text-foreground" : "border-b-transparent text-foreground/80"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
