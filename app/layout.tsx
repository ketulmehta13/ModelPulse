import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";
import { isLive, siteUrl } from "@/lib/site";
import { Footer } from "./footer";
import { Nav } from "./nav";
import { ThemeToggle } from "./theme-toggle";
import { container } from "./ui";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl("/")),
  title: { default: "ModelPulse: what's new and trending in AI", template: "%s | ModelPulse" },
  description: "What's new and trending in AI models, papers and open-source repos.",
  robots: { index: isLive() },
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
          <div className={`${container} flex flex-wrap items-center sm:gap-6 lg:gap-8`}>
            <Link href="/" className="flex h-12 items-center gap-2 font-semibold tracking-tight">
              <span className="pulse-dot" aria-hidden="true" />
              ModelPulse
            </Link>
            <Nav />
            <div className="ml-auto"><ThemeToggle /></div>
          </div>
        </header>
        <main className={`${container} pb-16`}>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
