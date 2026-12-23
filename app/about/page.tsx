import type { Metadata } from "next";
import Image from "next/image";
import type { ReactNode } from "react";
import { siteUrl } from "@/lib/site";
import { Icon, type IconName } from "../components/icons";
import { JsonLd } from "../components/json-ld";
import { GITHUB, LINKEDIN, PORTFOLIO, REQUEST_FORM } from "../links";
import { pageTitle, panel, sectionTitle, textLink } from "../ui";

const TITLE = "About ModelPulse – How It Works & Data Sources";
const DESCRIPTION =
  "How ModelPulse collects, ranks and explains new AI models, research papers and open-source repos, where the data comes from, and how to request a correction.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: siteUrl("/about") },
};

const WHY = [
  "AI moves faster than anyone can follow. Hundreds of new papers land on arXiv every day, new models appear on Hugging Face every hour, and new repos trend on GitHub every week. Most of it is written for researchers, and most AI news is either hype or behind a paywall.",
  "Students, developers and curious people end up jumping between tabs, Twitter threads and YouTube videos just to answer simple questions: What came out this week? Does it matter? Can I actually use it?",
  "ModelPulse puts the paper, the model and the code in one place, ranks them by real momentum instead of marketing, and explains each one in plain English, so you can keep up in five minutes a day.",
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
  { label: "Portfolio", text: "ketul.me", href: PORTFOLIO },
  { label: "GitHub", text: "ketulmehta13", href: GITHUB },
  { text: "LinkedIn", href: LINKEDIN },
];

const ABOUT_PAGE = {
  "@type": "AboutPage",
  name: TITLE,
  description: DESCRIPTION,
  url: siteUrl("/about"),
  author: { "@type": "Person", name: "Ketul Mehta", url: PORTFOLIO, sameAs: [GITHUB, LINKEDIN] },
};
const BREADCRUMBS = {
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: siteUrl("/") },
    { "@type": "ListItem", position: 2, name: "About", item: siteUrl("/about") },
  ],
};

function ExternalLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>;
}

export default function AboutPage() {
  return (
    <div className="py-8 leading-relaxed sm:py-10">
      <JsonLd data={ABOUT_PAGE} />
      <JsonLd data={BREADCRUMBS} />

      <h1 className={pageTitle}>About ModelPulse</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground sm:text-lg">
        ModelPulse tracks new and trending AI models, research papers and open-source repos, and explains each one in
        plain English.
      </p>

      <h2 className={`${sectionTitle} mt-10`}>Why we built this</h2>
      <div className="mt-3 max-w-prose space-y-4 text-muted-foreground">
        {WHY.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </div>

      <h2 className={`${sectionTitle} mt-10`}>Our principles</h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {PRINCIPLES.map(({ icon, name, text }) => (
          <li key={name} className={`${panel} p-5`}>
            <Icon name={icon} className="size-5 text-primary" />
            <h3 className="mt-3 font-bold">{name}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </li>
        ))}
      </ul>

      <h2 id="how-it-works" className={`${sectionTitle} mt-10 scroll-mt-28`}>How it works</h2>
      <ol className="mt-4 grid gap-4 sm:grid-cols-3">
        {STEPS.map(({ name, text }) => (
          <li key={name} className={`${panel} p-5`}>
            <h3 className="font-semibold">{name}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </li>
        ))}
      </ol>

      <h2 id="data-sources" className={`${sectionTitle} mt-10 scroll-mt-28`}>Data sources</h2>
      <ul className="mt-3 list-disc space-y-1 pl-5">
        {SOURCES.map(({ name, href }) => (
          <li key={name}><ExternalLink href={href} className={textLink}>{name}</ExternalLink></li>
        ))}
      </ul>
      <p className="mt-3 text-muted-foreground">Thank you to arXiv for use of its open access interoperability.</p>

      <h2 className={`${sectionTitle} mt-10`}>Data accuracy &amp; opt-out</h2>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        All models, papers and repositories on ModelPulse come from public APIs, and every page links back to its
        original source. Summaries are generated by AI and may contain mistakes. Always check the source before relying
        on them. If you are an author or maintainer and want an item corrected or removed, send a request through our{" "}
        <a href={REQUEST_FORM} className={`${textLink} font-semibold`}>Correction &amp; removal form</a>.
      </p>

      <hr className="my-10 border-border" />

      <section aria-label="Built and maintained by" className={`${panel} flex flex-col gap-4 p-5 sm:flex-row`}>
        <Image
          src="https://github.com/ketulmehta13.png"
          alt="Ketul Mehta"
          width={64}
          height={64}
          className="size-16 shrink-0 rounded-full border border-border"
        />
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">Built and maintained by</p>
          <p className="text-lg font-semibold text-foreground">Ketul Mehta</p>
          <p className="text-sm text-muted-foreground">Full-stack developer · B.E. CSE, LJ University · Ahmedabad, India</p>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {PROFILES.map(({ label, text, href }) => (
              <li key={href}>
                {label && <span className="text-muted-foreground">{label}: </span>}
                <ExternalLink
                  href={href}
                  className="text-foreground underline underline-offset-4 transition-colors duration-150 hover:text-link"
                >
                  {text}
                </ExternalLink>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
