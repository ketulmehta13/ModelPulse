import { panel } from "../ui";

const bar = "rounded bg-muted";

/** Same shape as a list page, so nothing jumps when the content arrives. `ownSearch` is for pages with a search box, see header-search.tsx. */
export function ListSkeleton({ ownSearch }: { ownSearch?: boolean }) {
  return (
    <div role="status" data-own-search={ownSearch || undefined} className="py-8 sm:py-10">
      <span className="sr-only">Loading…</span>
      <div className={`${bar} h-10 w-48`} />
      <div className={`${bar} mt-2 mb-6 h-6 max-w-lg`} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className={`${panel} h-52 p-5`}>
            <div className={`${bar} h-5 w-16`} />
            <div className={`${bar} mt-4 h-5 w-3/4`} />
            <div className={`${bar} mt-4 h-4`} />
            <div className={`${bar} mt-2 h-4 w-5/6`} />
          </div>
        ))}
      </div>
    </div>
  );
}
