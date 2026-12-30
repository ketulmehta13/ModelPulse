import Link from "next/link";
import { withFilters } from "@/lib/address";
import type { Filters } from "@/lib/filters";
import { Icon } from "./icons";

/** Switches a list between the fastest growing and the newest. With `withCode` it can also be narrowed to papers with code. `keep` holds other filters to carry along. */
export function SortLinks({ path, newest, withCode, keep }: { path: string; newest: boolean; withCode?: boolean; keep?: Filters }) {
  const address = (sort: boolean, code?: boolean) => withFilters(path, { ...keep, sort: sort ? "new" : undefined, code: code ? "1" : undefined });
  const options = [
    { label: keep?.q ? "Best match" : "Trending", href: address(false, withCode), active: !newest },
    { label: "Newest", href: address(true, withCode), active: newest },
  ];
  return (
    <nav aria-label="Sort" className="mb-6 flex gap-6 border-b border-border text-sm font-medium">
      {options.map(({ label, href, active }) => (
        <Link
          key={label}
          href={href}
          aria-current={active ? "true" : undefined}
          className={`-mb-px inline-flex min-h-11 items-center border-b-2 transition-colors duration-150 hover:text-foreground ${
            active ? "border-glow text-foreground" : "border-transparent text-muted-foreground"
          }`}
        >
          {label}
        </Link>
      ))}
      {withCode !== undefined && (
        <Link
          href={address(newest, !withCode)}
          aria-current={withCode ? "true" : undefined}
          title={withCode ? "Show all papers" : "Show only papers with public code"}
          className="group ml-auto inline-flex min-h-11 items-center"
        >
          {/* Replaced rather than recoloured: browsers can keep painting the old colours after a click. */}
          <span key={String(withCode)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${
            withCode ? "border-tone-repo/40 bg-tone-repo/10 text-tone-repo" : "border-border text-muted-foreground group-hover:text-foreground"
          }`}>
            <Icon name={withCode ? "check" : "code"} className="size-3.5" />Has code
          </span>
        </Link>
      )}
    </nav>
  );
}
