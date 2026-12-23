import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";
import { Nav } from "./nav";
import { ThemeToggle } from "./theme-toggle";

export const metadata: Metadata = {
  title: "ModelPulse",
  description: "What's new and trending in AI models, papers and open-source repos.",
  // Placeholder site: keep it out of search until the real pages exist.
  robots: { index: false },
};

// Runs before first paint so the page never flashes the wrong theme.
const themeScript = `(()=>{let t;try{t=localStorage.getItem("theme")}catch{}
if(t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.classList.add("dark")})()`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      {/* Extensions such as ColorZilla add attributes to <body> before React loads. */}
      <body suppressHydrationWarning>
        <header className="sticky top-0 z-10 border-b border-border bg-surface backdrop-blur">
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4 sm:gap-8">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="pulse-dot" aria-hidden="true" />
              ModelPulse
            </Link>
            <Nav />
            <div className="ml-auto"><ThemeToggle /></div>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 pb-16">{children}</main>
      </body>
    </html>
  );
}
