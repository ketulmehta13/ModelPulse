import { redirect } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { getDigestWeeks } from "@/lib/queries";
import { weekPath } from "@/lib/week";
import { pageTitle } from "../ui";

// Ingest refreshes this when a new week starts; the hour is the fallback.
export const revalidate = 3600;

export const metadata = pageMetadata({
  title: "Weekly AI Digest | ModelPulse",
  description: "The fastest-growing AI models, papers and open-source repos of each week.",
  path: "/weekly",
  indexable: false,
});

/** Sends visitors to the newest digest. */
export default async function WeeklyPage() {
  const [newest] = await getDigestWeeks();
  if (newest) redirect(weekPath(newest.week));
  return (
    <div className="py-8 sm:py-10">
      <h1 className={pageTitle}>Weekly digest</h1>
      <p className="mt-2 text-muted-foreground">The first digest appears after the next update.</p>
    </div>
  );
}
