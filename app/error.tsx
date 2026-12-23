"use client";

import { pageTitle, primaryButton } from "./ui";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section role="alert" className="py-16 sm:py-24">
      <h1 className={pageTitle}>Something went wrong</h1>
      <p className="mt-3 text-muted-foreground">This page could not be loaded. Please try again in a moment.</p>
      <button type="button" onClick={reset} className={`${primaryButton} mt-6`}>Try again</button>
    </section>
  );
}
