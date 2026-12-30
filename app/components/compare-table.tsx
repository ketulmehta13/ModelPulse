import Link from "next/link";
import type { ReactNode } from "react";
import { comparePath, type ComparedType } from "@/lib/compare";
import { formatDate, formatOwners, itemPath } from "@/lib/display";
import { iconButton, panel } from "../ui";
import { Icon } from "./icons";
import { AgeNote } from "./time-ago";

type Column = { slug: string; title: string; owners: string[] };

/** One row: its values, and optionally the label for the one that stands out. */
export function CompareRow({ name, items, cells, best }: { name: string; items: Column[]; cells: ReactNode[]; best?: { index: number; label: string } }) {
  return (
    // Roles are written out because phones show the rows as blocks, which removes the table meaning.
    <tr role="row" className="block border-t border-border px-4 py-4 lg:table-row lg:p-0">
      <th role="rowheader" scope="row" className="mb-1 block text-left text-sm font-semibold lg:mb-0 lg:table-cell lg:w-44 lg:border-t lg:border-border lg:px-5 lg:py-4 lg:align-top lg:font-medium lg:text-muted-foreground">
        {name}
      </th>
      {cells.map((cell, i) => (
        <td role="cell" key={items[i]!.slug} className="grid grid-cols-[2fr_3fr] gap-3 py-1.5 text-sm leading-relaxed lg:table-cell lg:border-t lg:border-l lg:border-border lg:px-5 lg:py-4 lg:align-top">
          <span className="line-clamp-2 self-start break-words text-muted-foreground lg:hidden">{items[i]!.title}</span>
          <span className="min-w-0 break-words">
            {cell}
            {best?.index === i && (
              <span className="ml-2 inline-block rounded-full border border-current px-2 text-xs whitespace-nowrap text-tone-repo">{best.label}</span>
            )}
          </span>
        </td>
      ))}
    </tr>
  );
}

/** Items side by side, each with a button to take it out. The rows are the children. */
export function CompareTable({ items, type, caption, children }: { items: Column[]; type: ComparedType; caption: string; children: ReactNode }) {
  return (
    <table role="table" className={`${panel} mt-6 block w-full border-separate border-spacing-0 lg:table lg:table-fixed`}>
      <caption className="sr-only">{caption}</caption>
      <thead role="rowgroup" className="block lg:table-header-group">
        <tr role="row" className="block p-4 lg:table-row lg:p-0">
          <td role="cell" className="hidden lg:table-cell lg:w-44" />
          {items.map(({ slug, title, owners }) => (
            <th role="columnheader" scope="col" key={slug} className="flex items-start gap-3 py-1.5 text-left font-normal lg:table-cell lg:border-l lg:border-border lg:p-5 lg:align-top">
              <div className="flex w-full items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link href={itemPath({ type, slug })} className="-my-2.5 block py-2.5 text-lg leading-snug font-semibold break-words hover:underline">{title}</Link>
                  {owners.length > 0 && <span className="text-sm text-muted-foreground">By {formatOwners(owners)}</span>}
                </div>
                <Link href={comparePath(items.map((item) => item.slug).filter((other) => other !== slug), type)} rel="nofollow" scroll={false}
                  aria-label={`Remove ${title}`} title="Remove" className={`${iconButton} -mt-2 -mr-3 shrink-0`}>
                  <Icon name="x" className="size-4.5" />
                </Link>
              </div>
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block lg:table-row-group">{children}</tbody>
    </table>
  );
}

export function Published({ date }: { date: string }) {
  return <><time dateTime={date}>{formatDate(date)}</time><AgeNote date={date} /></>;
}

const TABS = [
  { type: "model", label: "Models", href: "/compare" },
  { type: "repo", label: "Repo growth", href: "/compare/repos" },
  { type: "framework", label: "Frameworks", href: "/compare/frameworks" },
] as const;

/** Switches between the kinds of comparison. */
export function CompareTabs({ type }: { type: (typeof TABS)[number]["type"] }) {
  return (
    <nav aria-label="What to compare" className="mt-5 flex flex-wrap gap-2">
      {TABS.map((tab) => (
        <Link key={tab.type} href={tab.href} aria-current={tab.type === type ? "page" : undefined}
          className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors duration-150 lg:min-h-9 ${
            tab.type === type ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"
          }`}>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
