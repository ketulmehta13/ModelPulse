import Link from "next/link";
import type { AiTag } from "@/lib/constants";
import { formatTimeIst } from "@/lib/display";
import { getLastUpdated } from "@/lib/queries";
import { Icon, type IconName } from "./components/icons";
import { GITHUB, LINKEDIN, PORTFOLIO, REQUEST_FORM } from "./links";

type FooterLink = { href: string; label: string };
const tag = (slug: AiTag, label: string): FooterLink => ({ href: `/tag/${slug}`, label });

const COLUMNS: { heading: string; links: FooterLink[] }[] = [
  {
    heading: "Discover",
    // "Weekly digest" joins this list when /weekly exists.
    links: [
      { href: "/models", label: "Models" },
      { href: "/papers", label: "Papers" },
      { href: "/repos", label: "Repos" },
      { href: "/trending", label: "Trending now" },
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
      { href: "/about", label: "About ModelPulse" },
      { href: "/about#how-it-works", label: "How it works" },
      { href: "/about#data-sources", label: "Data sources" },
      { href: REQUEST_FORM, label: "Corrections & removal" },
    ],
  },
];

const PROFILES: { href: string; label: string; icon: IconName }[] = [
  { href: `${GITHUB}/ModelPulse`, label: "ModelPulse on GitHub", icon: "github" },
  { href: LINKEDIN, label: "Ketul Mehta on LinkedIn", icon: "linkedin" },
];

const quietLink = "transition-colors duration-150 hover:text-foreground";

/** The footer is on every page, so a database problem must not break it. */
async function LastUpdate() {
  const date = await getLastUpdated().catch(() => undefined);
  return date && <> · last update <time dateTime={date.toISOString()}>{formatTimeIst(date)}</time></>;
}

export function Footer() {
  return (
    <footer className="border-t border-border bg-card text-sm text-muted-foreground">
      <div className="mx-auto max-w-5xl px-4 py-10 lg:py-12">
        <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <div>
            <p className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
              <span className="size-2 rounded-full bg-glow" aria-hidden="true" />
              ModelPulse
            </p>
            <p className="mt-3 max-w-xs">AI never slows down. Stay ahead of it, in plain English.</p>
            <p className="mt-3 flex items-baseline gap-2">
              <span className="size-2 shrink-0 rounded-full bg-tone-repo" aria-hidden="true" />
              <span>Fresh every 4 hours<LastUpdate /></span>
            </p>
            <ul className="mt-2 -ml-2.5 flex">
              {PROFILES.map(({ href, label, icon }) => (
                <li key={href}>
                  <a
                    href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
                    className={`flex size-11 items-center justify-center ${quietLink}`}
                  >
                    <Icon name={icon} className="size-6" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <nav aria-label="Footer" className="contents">
            {COLUMNS.map(({ heading, links }) => (
              <div key={heading}>
                <h2 className="font-semibold text-foreground">{heading}</h2>
                <ul className="mt-2">
                  {links.map(({ href, label }) => (
                    <li key={href}>
                      <Link href={href} className={`inline-flex min-h-11 items-center lg:min-h-8 ${quietLink}`}>{label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-border pt-6 text-xs md:flex-row md:items-center md:justify-between md:gap-8">
          <p className="flex shrink-0 items-center gap-1">
            © 2026 ModelPulse · Crafted by
            <a
              href={PORTFOLIO} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center underline-offset-4 transition-colors duration-150 hover:text-link hover:underline lg:min-h-8"
            >
              Ketul Mehta
            </a>
          </p>
          <p>Built on public data from Hugging Face, arXiv and GitHub. Summaries are AI-generated and may contain mistakes.</p>
        </div>
        <p className="mt-3 text-[0.6875rem]">Thank you to arXiv for use of its open access interoperability.</p>
      </div>
    </footer>
  );
}
