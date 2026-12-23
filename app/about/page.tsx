import type { Metadata } from "next";
import { pageTitle, sectionTitle, textLink } from "../ui";

export const metadata: Metadata = {
  title: "About",
  description: "How ModelPulse finds, links and ranks new AI models, papers and open-source repos.",
};

const SOURCES = [
  { name: "Hugging Face", href: "https://huggingface.co", text: "models, and the papers its community picks each day" },
  { name: "arXiv", href: "https://arxiv.org", text: "research papers in AI, language, machine learning and vision" },
  { name: "GitHub", href: "https://github.com", text: "open-source AI projects created in the last 30 days" },
];

export default function AboutPage() {
  return (
    <div className="max-w-2xl py-8 leading-relaxed sm:py-10">
      <h1 className={pageTitle}>About ModelPulse</h1>
      <p className="mt-3 text-muted-foreground sm:text-lg">
        ModelPulse shows what is new and growing in AI: models, research papers and open-source repos in one place.
      </p>

      <h2 className={`${sectionTitle} mt-8`}>Where the data comes from</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {SOURCES.map(({ name, href, text }) => (
          <li key={name}><a href={href} className={textLink}>{name}</a>: {text}</li>
        ))}
      </ul>
      <p className="mt-3">
        Everything comes through their free public interfaces. Papers are never copied here; every page links to the original.
        ModelPulse is not affiliated with any of these sites.
      </p>

      <h2 className={`${sectionTitle} mt-8`}>How trending works</h2>
      <p className="mt-2">
        The ranking looks at growth, not size: how many likes, upvotes or stars an item gained in the last 24 hours and
        7 days. A small project that is taking off can rank above a famous one that is standing still. Models, papers and
        repos are each scored against their own kind.
      </p>

      <h2 className={`${sectionTitle} mt-8`}>How items are linked</h2>
      <p className="mt-2">
        A model or repo is linked to a paper when its own page names that paper, or when the paper names it as its code.
      </p>
    </div>
  );
}
