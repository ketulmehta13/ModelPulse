import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatNumber, TYPE_INFO } from "@/lib/display";
import { getTypeCounts } from "@/lib/queries";
import { breadcrumbs, pageMetadata } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import { Icon, type IconName } from "../components/icons";
import { JsonLd } from "../components/json-ld";
import { GITHUB, LINKEDIN, PORTFOLIO, REQUEST_FORM } from "../links";
import { panel, secondaryButton, sectionTitle, textLink } from "../ui";

const TITLE = "About ModelPulse – How It Works & Data Sources";
const DESCRIPTION =
  "How ModelPulse collects, ranks and explains new AI models, research papers and open-source repos, where the data comes from, and how to request a correction.";

// The counts are refreshed with the rest of the site after each ingest.
export const revalidate = 3600;

export const metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: "/about" });

const WHY_LEAD = "AI moves faster than anyone can follow.";
const WHY = [
  "Hundreds of new papers land on arXiv every day, new models appear on Hugging Face every hour, and new repos trend on GitHub every week. Most of it is written for researchers, and most AI news is either hype or behind a paywall.",
  "Students, developers and curious people end up jumping between tabs, Twitter threads and YouTube videos just to answer simple questions: What came out this week? Does it matter? Can I actually use it?",
  "ModelPulse puts the paper, the model and the code in one place, ranks them by real momentum instead of marketing, and explains each one in plain English, so you can keep up in five minutes a day.",
];

/** The questions from the text above, each with the page that answers it. */
const ANSWERS = [
  { question: "What came out this week?", answer: "Read the weekly digest", href: "/weekly" },
  { question: "Does it matter?", answer: "See what is growing fastest", href: "/trending" },
  { question: "Can I actually use it?", answer: "Browse open-weight models", href: "/trending?type=model&open=1" },
];

const PRINCIPLES: { icon: IconName; name: string; text: string }[] = [
  { icon: "link", name: "Source first", text: "Every item links straight to its original paper, model page or repo." },
  { icon: "trendingUp", name: "Momentum, not hype", text: "Rankings come from real growth in stars, likes, downloads and upvotes, never from paid placement." },
  { icon: "bookOpen", name: "Plain English", text: "Short summaries anyone can read, with the original always one click away." },
  { icon: "shieldCheck", name: "No accounts, no tracking", text: "Browse everything without signing up. We don't collect personal data." },
];

const STEPS = [
  { name: "Collect", text: "Every few hours we read public data from Hugging Face, arXiv and GitHub." },
  { name: "Rank", text: "Items are ranked by how fast they are growing, not by total size." },
  { name: "Explain", text: "Each top item gets a short AI-written summary and tags." },
];

const SOURCES = [
  { name: "Hugging Face", href: "https://huggingface.co" },
  { name: "arXiv", href: "https://arxiv.org" },
  { name: "GitHub", href: "https://github.com" },
];

const PROFILES = [
  { text: "ketul.me", href: PORTFOLIO },
  { text: "GitHub", href: GITHUB },
  { text: "LinkedIn", href: LINKEDIN },
];

const ABOUT_PAGE = {
  "@type": "AboutPage",
  name: TITLE,
  description: DESCRIPTION,
  url: siteUrl("/about"),
  author: { "@type": "Person", name: "Ketul Mehta", url: PORTFOLIO, sameAs: [GITHUB, LINKEDIN] },
};

function ExternalLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>;
}

/** A flat line that spikes once, like a heart monitor. Decoration only. */
function PulseLine() {
  return (
    <svg viewBox="0 0 1200 96" preserveAspectRatio="none" className="mt-8 h-14 w-full text-glow sm:h-20" fill="none" aria-hidden="true">
      <path d="M0 60H1200" className="text-border" stroke="currentColor" vectorEffect="non-scaling-stroke" />
      <path
        d="M330 60H470l16-14 16 14h34l14 12 26-68 28 88 20-32h36l20-18 22 18H870"
        stroke="currentColor" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

const tile = `${panel} p-5 sm:p-7`;

export default async function AboutPage() {
  const counts = await getTypeCounts();
  return (
    <div className="leading-relaxed">
      <JsonLd data={ABOUT_PAGE} />
      <JsonLd data={breadcrumbs(["About", "/about"])} />

      <header className="hero-glow pt-10 sm:pt-14">
        <div className="grid items-end gap-8 lg:grid-cols-[1fr_auto] lg:gap-16">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">About ModelPulse</h1>
            <p className="mt-4 max-w-2xl text-muted-foreground sm:text-lg">
              ModelPulse tracks new and trending AI models, research papers and open-source repos, and explains each one
              in plain English.
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-6 sm:flex sm:gap-10">
            {counts.map(({ type, count }) => (
              <div key={type} className="flex flex-col-reverse">
                <dt className="text-sm text-muted-foreground">{TYPE_INFO[type].plural} tracked</dt>
                <dd className="text-2xl font-bold tracking-tight tabular-nums sm:text-4xl">{formatNumber(count)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <PulseLine />
      </header>

      <div className="mt-8 grid gap-4 lg:grid-cols-12">
        <section className={`${tile} lg:col-span-7`}>
          <h2 className="text-sm font-medium text-muted-foreground">Why we built this</h2>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{WHY_LEAD}</p>
          <div className="mt-4 space-y-4 text-muted-foreground">
            {WHY.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>
        </section>

        <section className={`${panel} flex flex-col overflow-hidden lg:col-span-5`}>
          <h2 className="px-5 pt-5 text-sm font-medium text-muted-foreground sm:px-7 sm:pt-7">Three questions, answered</h2>
          <ul className="mt-2 flex flex-1 flex-col divide-y divide-border">
            {ANSWERS.map(({ question, answer, href }) => (
              <li key={href} className="flex flex-1">
                <Link href={href} className="group flex flex-1 flex-col justify-center px-5 py-5 transition-colors duration-150 hover:bg-muted sm:px-7">
                  <span className="text-lg font-semibold tracking-tight">{question}</span>
                  <span className="mt-1 text-sm text-link group-hover:underline underline-offset-4">{answer} <span aria-hidden="true">→</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section id="how-it-works" className={`${tile} scroll-mt-28 lg:col-span-12 lg:scroll-mt-20`}>
          <h2 className={sectionTitle}>How it works</h2>
          {/* A line joins the steps: down the side on phones, across the top on wider screens. */}
          <ol className="mt-6 grid md:grid-cols-3">
            {STEPS.map(({ name, text }, i) => (
              <li key={name} className="relative border-l border-border pb-8 pl-7 last:border-transparent last:pb-0 md:border-t md:border-l-0 md:pt-7 md:pr-8 md:pb-0 md:pl-0 md:last:border-border">
                <span
                  aria-hidden="true"
                  className="absolute top-0 -left-3.5 grid size-7 place-items-center rounded-full border border-primary bg-card text-sm font-semibold text-link md:-top-3.5 md:left-0"
                >
                  {i + 1}
                </span>
                <h3 className="font-semibold">{name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="py-6 lg:col-span-12">
          <h2 className={sectionTitle}>Our principles</h2>
          <ul className="mt-5 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
            {PRINCIPLES.map(({ icon, name, text }) => (
              <li key={name} className="border-t border-border pt-4">
                <Icon name={icon} className="size-5 text-primary" />
                <h3 className="mt-3 font-semibold">{name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="data-sources" className={`${tile} scroll-mt-28 lg:col-span-5 lg:scroll-mt-20`}>
          <h2 className={sectionTitle}>Data sources</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {SOURCES.map(({ name, href }) => (
              <li key={name}><ExternalLink href={href} className={secondaryButton}>{name}</ExternalLink></li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">Thank you to arXiv for use of its open access interoperability.</p>
        </section>

        <section className={`${tile} lg:col-span-7`}>
          <h2 className={sectionTitle}>Data accuracy &amp; opt-out</h2>
          <p className="mt-3 text-sm text-muted-foreground">
            All models, papers and repositories on ModelPulse come from public APIs, and every page links back to its
            original source. Summaries are generated by AI and may contain mistakes. Always check the source before
            relying on them. If you are an author or maintainer and want an item corrected or removed, send a request
            through our <a href={REQUEST_FORM} className={`${textLink} font-semibold`}>Correction &amp; removal form</a>.
          </p>
        </section>
      </div>

      <section aria-label="Built by" className="mt-8 flex flex-wrap items-center gap-x-3 text-sm">
        <Image
          src="https://github.com/ketulmehta13.png"
          alt=""
          width={40}
          height={40}
          className="size-10 rounded-full border border-border"
        />
        <p className="mr-3 text-muted-foreground">Built by <span className="font-semibold text-foreground">Ketul Mehta</span></p>
        <ul className="flex flex-wrap gap-x-5">
          {PROFILES.map(({ text, href }) => (
            <li key={href}>
              <ExternalLink href={href} className={`${textLink} inline-flex min-h-11 items-center`}>{text}</ExternalLink>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
