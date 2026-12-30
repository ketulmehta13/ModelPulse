import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";
import { isLive, siteUrl } from "@/lib/site";
import { HeaderSearch } from "./components/header-search";
import { SavedLink } from "./components/save-button";
import { VisitTracker } from "./components/use-visit";
import { Footer } from "./footer";
import { Nav } from "./nav";
import { ThemeToggle } from "./theme-toggle";
import { container } from "./ui";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl("/")),
  title: { default: "ModelPulse: what's new and trending in AI", template: "%s | ModelPulse" },
  description: "What's new and trending in AI models, papers and open-source repos.",
  robots: { index: isLive() },
};

// Dark is the default. Runs before first paint, so visitors who chose light never see a dark flash.
const themeScript = `try{if(localStorage.getItem("theme")==="light")document.documentElement.classList.remove("dark")}catch{}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      {/* Extensions such as ColorZilla add attributes to <body> before React loads. */}
      <body suppressHydrationWarning className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-10 border-b border-border bg-surface backdrop-blur">
          {/* Equal side columns keep the menu in the exact middle. On phones it gets its own row. */}
          <div className={`${container} flex flex-wrap items-center md:grid md:grid-cols-[1fr_auto_1fr]`}>
            <Link href="/" className="flex h-12 items-center gap-2 justify-self-start font-semibold tracking-tight">
              <span className="pulse-dot" aria-hidden="true" />
              ModelPulse
            </Link>
            <Nav />
            <div className="ml-auto flex items-center lg:gap-1"><HeaderSearch /><SavedLink /><ThemeToggle /></div>
          </div>
        </header>
        {/* Full-width bands are as wide as the window, which includes the scrollbar, so the extra is cut off. */}
        <div className="grow overflow-x-clip">
          <main className={`${container} pb-16`}>{children}</main>
        </div>
        <Footer />
        <VisitTracker />
        <Analytics />
      </body>
    </html>
  );
}
