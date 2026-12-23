import Link from "next/link";
import { primaryButton, secondaryButton } from "./ui";

export default function NotFound() {
  return (
    <section className="py-16 sm:py-24">
      <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Page not found</h1>
      <p className="mt-3 text-muted-foreground sm:text-lg">This page doesn&apos;t exist, or it has moved.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/" className={primaryButton}>Go to the home page</Link>
        <Link href="/trending" className={secondaryButton}>Browse trending</Link>
      </div>
    </section>
  );
}
