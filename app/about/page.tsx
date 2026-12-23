import Image from "next/image";
import type { ReactNode } from "react";
import { breadcrumbs, pageMetadata } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import { Icon, type IconName } from "../components/icons";
import { JsonLd } from "../components/json-ld";
import { GITHUB, LINKEDIN, PORTFOLIO, REQUEST_FORM } from "../links";
import { pageTitle, panel, secondaryButton, sectionTitle, textLink } from "../ui";

const TITLE = "About ModelPulse – How It Works & Data Sources";
const DESCRIPTION =
  "How ModelPulse collects, ranks and explains new AI models, research papers and open-source repos, where the data comes from, and how to request a correction.";

export const metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: "/about" });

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

/** Heading on the left and content on the right; stacked on small screens. */
function Row({ id, heading, children }: { id?: string; heading: string; children: ReactNode }) {
  return (
    <section id={id} className="grid scroll-mt-24 gap-4 border-t border-border py-8 lg:grid-cols-[16rem_1fr] lg:gap-10 lg:scroll-mt-14">
      <h2 className={sectionTitle}>{heading}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <div className="pt-8 leading-relaxed sm:pt-10">
      <JsonLd data={ABOUT_PAGE} />
      <JsonLd data={breadcrumbs(["About", "/about"])} />

      <h1 className={pageTitle}>About ModelPulse</h1>
      <p className="mt-3 mb-8 max-w-2xl text-muted-foreground sm:text-lg">
        ModelPulse tracks new and trending AI models, research papers and open-source repos, and explains each one in
        plain English.
      </p>

      <Row heading="Why we built this">
        <div className="max-w-3xl space-y-4 text-muted-foreground">
          {WHY.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </div>
      </Row>

      <Row heading="Our principles">
        <ul className={`${panel} grid gap-x-8 gap-y-6 p-5 sm:grid-cols-2 sm:p-6`}>
          {PRINCIPLES.map(({ icon, name, text }) => (
            <li key={name} className="flex gap-3">
              <Icon name={icon} className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <h3 className="font-semibold">{name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Row>

      <Row id="how-it-works" heading="How it works">
        <ol className={`${panel} grid gap-x-8 gap-y-6 p-5 sm:grid-cols-3 sm:p-6`}>
          {STEPS.map(({ name, text }, i) => (
            <li key={name}>
              <h3 className="font-semibold"><span className="mr-2 text-primary" aria-hidden="true">{i + 1}</span>{name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </Row>

      <Row id="data-sources" heading="Data sources">
        <ul className="flex flex-wrap gap-2">
          {SOURCES.map(({ name, href }) => (
            <li key={name}><ExternalLink href={href} className={secondaryButton}>{name}</ExternalLink></li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">Thank you to arXiv for use of its open access interoperability.</p>
      </Row>

      <Row heading="Data accuracy &amp; opt-out">
        <p className="max-w-3xl text-muted-foreground">
          All models, papers and repositories on ModelPulse come from public APIs, and every page links back to its
          original source. Summaries are generated by AI and may contain mistakes. Always check the source before relying
          on them. If you are an author or maintainer and want an item corrected or removed, send a request through our{" "}
          <a href={REQUEST_FORM} className={`${textLink} font-semibold`}>Correction &amp; removal form</a>.
        </p>
      </Row>

      <Row heading="Built by">
        <div className="flex flex-wrap items-center gap-x-3">
          <Image
            src="https://github.com/ketulmehta13.png"
            alt=""
            width={40}
            height={40}
            className="size-10 rounded-full border border-border"
          />
          <p className="mr-3 font-semibold">Ketul Mehta</p>
          <ul className="flex flex-wrap gap-x-5 text-sm">
            {PROFILES.map(({ text, href }) => (
              <li key={href}>
                <ExternalLink href={href} className={`${textLink} inline-flex min-h-11 items-center`}>{text}</ExternalLink>
              </li>
            ))}
          </ul>
        </div>
      </Row>
    </div>
  );
}
