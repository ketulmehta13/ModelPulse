import { redirect } from "next/navigation";
import { monthPath } from "@/lib/month";
import { getMonths } from "@/lib/queries";
import { pageMetadata } from "@/lib/seo";
import { pageTitle } from "../ui";

export const revalidate = 3600;

export const metadata = pageMetadata({
  title: "The State of AI, Month by Month | ModelPulse",
  description: "What grew, what was new and which topics were busy in AI, one page a month.",
  path: "/monthly",
  indexable: false,
});

/** Sends visitors to the newest report. */
export default async function MonthlyIndex() {
  const [newest] = await getMonths();
  if (newest) redirect(monthPath(newest.month));
  return (
    <div className="py-8 sm:py-10">
      <h1 className={pageTitle}>Monthly report</h1>
      <p className="mt-2 text-muted-foreground">The first report appears after the next update.</p>
    </div>
  );
}
