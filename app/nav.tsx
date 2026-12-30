"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeaderPanel } from "./components/header-panel";
import { Icon } from "./components/icons";
import { MORE } from "./explore";
import { container } from "./ui";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/trending", label: "Trending" },
  { href: "/models", label: "Models" },
  { href: "/papers", label: "Papers" },
  { href: "/repos", label: "Repos" },
  // Only where there is room. Everywhere else they are the first ones under "More".
  { href: "/frameworks", label: "Frameworks", wide: true },
  { href: "/compare", label: "Compare", wide: true },
];

const tab = (active: boolean) =>
  `h-11 items-center border-y-2 border-t-transparent transition-colors duration-150 hover:text-foreground md:h-14 ${
    active ? "border-b-glow text-foreground" : "border-b-transparent text-foreground/80"
  }`;

export function Nav() {
  const pathname = usePathname();
  const isIn = (href: string) => pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  const inMore = !NAV.some(({ href, wide }) => !wide && isIn(href)) && MORE.some(({ href }) => isIn(href));
  const inWide = NAV.some(({ href, wide }) => wide && isIn(href));
  return (
    <nav aria-label="Main" className="order-last flex w-full justify-between gap-1 text-sm font-medium max-[359px]:text-xs md:order-none md:w-auto md:gap-6">
      {NAV.map(({ href, label, wide }) => (
        <Link key={href} href={href} aria-current={pathname === href ? "page" : isIn(href) ? "true" : undefined}
          className={`${wide ? "hidden lg:inline-flex" : "inline-flex"} ${tab(isIn(href))}`}>
          {label}
        </Link>
      ))}
      <HeaderPanel
        button={<>More<Icon name="chevronDown" className="size-3.5 transition-transform duration-150 group-open:rotate-180" /></>}
        buttonClass={`flex gap-0.5 ${tab(inMore)} ${inWide ? "lg:border-b-transparent" : ""}`}
        className="max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain md:max-h-[calc(100dvh-4rem)]"
      >
        <ul className={`${container} grid gap-x-4 py-3 sm:grid-cols-2 lg:grid-cols-3 lg:py-5`}>
          {MORE.map(({ href, label, text, icon }) => (
            <li key={href}>
              <Link href={href} aria-current={pathname === href ? "page" : undefined}
                className="-mx-2 flex min-h-11 items-start gap-3 rounded-lg px-2 py-2 hover:bg-muted aria-[current=page]:bg-muted lg:py-3">
                <Icon name={icon} className="mt-0.5 size-4.5 shrink-0 text-link" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block text-xs font-normal text-muted-foreground">{text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </HeaderPanel>
    </nav>
  );
}
