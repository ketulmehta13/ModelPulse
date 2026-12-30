import { VISITOR_LIMIT } from "@/lib/ask";
import { pageMetadata } from "@/lib/seo";
import { Breadcrumb } from "../components/breadcrumb";
import { pageTitle } from "../ui";
import { AskForm } from "./ask-form";

export const metadata = pageMetadata({
  title: "Ask About AI Models and Tools | ModelPulse",
  description: "Ask a question about AI models, papers or open-source tools and get a short answer in plain English, with links to where it comes from.",
  path: "/ask",
});

/** The AI may need several tries before it answers. */
export const maxDuration = 60;

export default function AskPage() {
  return (
    <div className="py-6 sm:py-8">
      <Breadcrumb steps={[["Ask", "/ask"]]} />
      <h1 className={`${pageTitle} mt-5`}>Ask about AI</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">Type a question. You get a short answer based on what ModelPulse knows, with the pages it came from.</p>
      <AskForm />
      <p className="mt-8 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        Answers are written by AI and can be wrong, so check the pages below them. You get up to {VISITOR_LIMIT} written answers a day.
        Your question goes to an outside AI service, which may use it to improve its products, so leave out anything private. We don&apos;t keep the question itself, only the answer for a day, in case someone asks the same.
      </p>
    </div>
  );
}
