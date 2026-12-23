import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";
import { Nav } from "./nav";
import { ThemeToggle } from "./theme-toggle";
import { textLink } from "./ui";

export const metadata: Metadata = {
  title: { default: "ModelPulse: what's new and trending in AI", template: "%s | ModelPulse" },
  description: "What's new and trending in AI models, papers and open-source repos.",
  // Kept out of search until summaries and the SEO step are ready.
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
          <div className="mx-auto flex max-w-5xl flex-wrap items-center px-4 sm:gap-8">
            <Link href="/" className="flex h-12 items-center gap-2 font-semibold tracking-tight">
              <span className="pulse-dot" aria-hidden="true" />
              ModelPulse
            </Link>
            <Nav />
            <div className="ml-auto"><ThemeToggle /></div>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 pb-16">{children}</main>
        <footer className="border-t border-border bg-card">
          <div className="mx-auto max-w-5xl space-y-2 px-4 py-8 text-sm text-muted-foreground">
            <p>
              Data from <a href="https://huggingface.co" className={textLink}>Hugging Face</a>,{" "}
              <a href="https://arxiv.org" className={textLink}>arXiv</a> and{" "}
              <a href="https://github.com" className={textLink}>GitHub</a>.
            </p>
            <p>Thank you to arXiv for use of its open access interoperability.</p>
            <p><Link href="/about" className={textLink}>About ModelPulse</Link></p>
          </div>
        </footer>
      </body>
    </html>
  );
}
