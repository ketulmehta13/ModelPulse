import Link from "next/link";
import { primaryButton, secondaryButton } from "../ui";
import { SearchBox } from "./search-box";

export function SearchForm() {
  return (
    <form action="/trending" role="search" data-own-search className="mt-6 flex max-w-2xl flex-wrap gap-3">
      <SearchBox required aria-label="Search models, papers and repos"
        placeholder="Search models, papers and repos" wrapperClass="min-w-0 flex-1 basis-full sm:basis-0" />
      <button className={primaryButton}>Search</button>
      <Link href="/trending" className={secondaryButton}>Browse trending</Link>
    </form>
  );
}
