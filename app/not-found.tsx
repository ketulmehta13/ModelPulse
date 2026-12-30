import Link from "next/link";
import { SearchForm } from "./components/search-form";
import { secondaryButton } from "./ui";

export default function NotFound() {
  return (
    <section className="py-16 sm:py-24">
      <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Page not found</h1>
      <p className="mt-3 text-muted-foreground sm:text-lg">This page doesn&apos;t exist, or it has moved. Try a search, or pick a page from the menu.</p>
      <SearchForm />
      <Link href="/" className={`${secondaryButton} mt-3`}>Go to the home page</Link>
    </section>
  );
}
