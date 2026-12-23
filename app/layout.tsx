import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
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
      <body>
        <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <span className="text-xl font-bold">ModelPulse</span>
          <ThemeToggle />
        </header>
        <main className="mx-auto max-w-5xl px-4 pb-16">{children}</main>
      </body>
    </html>
  );
}
