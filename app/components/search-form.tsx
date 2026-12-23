import Link from "next/link";
import { field, primaryButton, secondaryButton } from "../ui";

export function SearchForm() {
  return (
    <form action="/trending" role="search" className="mt-6 flex max-w-2xl flex-wrap gap-3">
      <input type="search" name="q" required maxLength={80} aria-label="Search models, papers and repos"
        placeholder="Search models, papers and repos" className={`${field} min-w-0 flex-1 basis-full sm:basis-0`} />
      <button className={primaryButton}>Search</button>
      <Link href="/trending" className={secondaryButton}>Browse trending</Link>
    </form>
  );
}
