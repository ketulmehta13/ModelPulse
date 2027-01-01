import Link from "next/link";
import type { AiTag } from "@/lib/constants";
import { Icon, type IconName } from "./components/icons";
import { EMAIL, GITHUB, LINKEDIN } from "./links";
import { container } from "./ui";

type FooterLink = { href: string; label: string };
const tag = (slug: AiTag, label: string): FooterLink => ({ href: `/tag/${slug}`, label });

const COLUMNS: { heading: string; links: FooterLink[] }[] = [
  {
    heading: "Discover",
    links: [
      { href: "/models", label: "Models" },
      { href: "/papers", label: "Papers" },
      { href: "/repos", label: "Repos" },
      { href: "/frameworks", label: "Frameworks" },
      { href: "/best", label: "Best for…" },
      { href: "/trending", label: "Trending now" },
      { href: "/weekly", label: "Weekly digest" },
      { href: "/monthly", label: "Monthly report" },
      { href: "/prices", label: "Prices and scores" },
      { href: "/cost", label: "AI cost checker" },
      { href: "/spotted", label: "Spotted early" },
    ],
  },
  {
    heading: "Dive deeper",
    links: [
      tag("llm", "LLMs"), tag("agents", "Agents"), tag("open-weights", "Open weights"),
      tag("vision", "Vision"), tag("rag", "RAG"), tag("small-model", "Small models"),
    ],
  },
  {
    heading: "Behind the pulse",
    links: [
      { href: "/ask", label: "Ask about AI" },
      { href: "/stack", label: "Stack finder" },
      { href: "/compare", label: "Compare models" },
      { href: "/compare/repos", label: "Compare repos" },
      { href: "/compare/frameworks", label: "Compare frameworks" },
      { href: "/rss", label: "RSS feeds" },
      { href: "/guide", label: "Beginner's guide" },
      { href: "/about", label: "About ModelPulse" },
      { href: "/about#how-it-works", label: "How it works" },
      { href: "/about#data-sources", label: "Data sources" },
    ],
  },
];

const PROFILES: { href: string; label: string; icon: IconName }[] = [
  { href: GITHUB, label: "GitHub", icon: "github" },
  { href: LINKEDIN, label: "LinkedIn", icon: "linkedin" },
  { href: EMAIL, label: "Email", icon: "mail" },
];

const quietLink = "transition-colors duration-150 hover:text-foreground";

export function Footer() {
  return (
    <footer className="footer-canvas border-t border-border text-sm text-muted-foreground">
      <div className={`${container} py-7 lg:py-8`}>
        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-[1.2fr_1.2fr_1.2fr_1.6fr]">
          <div className="grid grid-cols-[1fr_auto] items-center sm:block">
            <p className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
              <span className="size-2 rounded-full bg-glow" aria-hidden="true" />
              ModelPulse
            </p>
            <p className="row-start-2 max-w-xs sm:mt-2">Every breakthrough starts as a spike. Catch it early.</p>
            <div className="row-span-2 sm:mt-4">
              <h2 className="font-semibold text-foreground">Reach out to me</h2>
              <ul className="-ml-3 flex">
                {PROFILES.map(({ href, label, icon }) => (
                  <li key={href}>
                    <a
                      href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
                      className={`flex size-11 items-center justify-center ${quietLink}`}
                    >
                      <Icon name={icon} className="size-5" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <nav aria-label="Footer" className="contents">
            {COLUMNS.map(({ heading, links }) => (
              <div key={heading}>
                <h2 className="font-semibold text-foreground">{heading}</h2>
                <ul className="mt-1 grid grid-cols-2 gap-x-4">
                  {links.map(({ href, label }) => (
                    <li key={href}>
                      <Link href={href} className={`inline-flex min-h-10 items-center lg:min-h-7 ${quietLink}`}>{label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
