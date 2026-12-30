import Link from "next/link";
import { withFilters } from "@/lib/address";
import type { Filters } from "@/lib/filters";
import { FRAMEWORK_GROUPS, FRAMEWORKS, LANGUAGES } from "@/lib/frameworks";
import { field, primaryButton, secondaryButton } from "../ui";
import { MainSearch } from "./main-search";
import { SearchBox } from "./search-box";

const label = "mb-1 block text-xs text-muted-foreground";

/** Search, framework and programming language for the repo list. Links and a plain form, so it works without JavaScript. */
export function RepoFilters({ filters }: { filters: Filters }) {
  const { q, stack, framework, sort } = filters;
  const languages = [{ id: undefined, name: "All languages" }, ...LANGUAGES];
  return (
    <div className="mt-5 mb-4">
      <form key={`${q}${stack}${framework}`} action="/repos" className="flex flex-wrap items-end gap-3">
        {stack && <input type="hidden" name="stack" value={stack} />}
        {sort && <input type="hidden" name="sort" value={sort} />}
        <MainSearch className="min-w-0 basis-full sm:flex-1 sm:basis-0">
          <label htmlFor="q" className={label}>Search repos</label>
          <SearchBox id="q" only="repo" defaultValue={q} placeholder="Name, topic or owner" />
        </MainSearch>
        <div className="min-w-0 flex-1 sm:max-w-64">
          <label htmlFor="framework" className={label}>Framework</label>
          <select id="framework" name="framework" defaultValue={framework ?? ""} className={field}>
            <option value="">Any framework</option>
            {FRAMEWORK_GROUPS.map((group) => (
              <optgroup key={group.id} label={group.name}>
                <option value={group.id}>All of these</option>
                {FRAMEWORKS.filter((item) => item.group === group.id).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <button className={primaryButton}>Search</button>
        {(q || stack || framework) && <Link href={withFilters("/repos", { sort })} className={secondaryButton}>Clear</Link>}
      </form>
      <nav aria-label="Programming language" className="mt-4">
        <ul className="flex flex-wrap gap-2">
          {languages.map(({ id, name }) => {
            const active = stack === id;
            return (
              // Replaced rather than recoloured: browsers can keep painting the old colours after a click.
              <li key={`${name}${active}`}>
                <Link
                  href={withFilters("/repos", { q, framework, sort, stack: id as Filters["stack"] })}
                  aria-current={active ? "true" : undefined}
                  className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium lg:min-h-9 ${
                    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-card-foreground hover:bg-muted"
                  }`}
                >
                  {name}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
