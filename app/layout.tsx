import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";
import { ThemeToggle } from "./theme-toggle";

export const metadata: Metadata = {
  title: "ModelPulse",
  description: "What's new and trending in AI models, papers and open-source repos.",
  // Placeholder site: keep it out of search until the real pages exist.
  robots: { index: false },
};

// Sections of the home page until each type has its own page (step 5).
const NAV = [
  { href: "/#model", label: "Models" },
  { href: "/#paper", label: "Papers" },
  { href: "/#repo", label: "Repos" },
];

// Runs before first paint so the page never flashes the wrong theme.
const themeScript = `(()=>{let t;try{t=localStorage.getItem("theme")}catch{}
if(t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.classList.add("dark")})()`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <header className="sticky top-0 z-10 border-b border-border bg-surface backdrop-blur">
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4 sm:gap-8">
            <Link href="/" className="font-semibold tracking-tight">ModelPulse</Link>
            <nav aria-label="Main" className="flex gap-3 text-sm text-muted-foreground sm:gap-5">
              {NAV.map(({ href, label }) => (
                <Link key={href} href={href} className="py-2 transition-colors duration-150 hover:text-primary">{label}</Link>
              ))}
            </nav>
            <div className="ml-auto"><ThemeToggle /></div>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 pb-16">{children}</main>
      </body>
    </html>
  );
}
