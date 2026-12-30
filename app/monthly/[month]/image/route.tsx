import { shareImage } from "@/app/components/share-image";
import { formatNumber } from "@/lib/display";
import { monthName } from "@/lib/month";
import { getMonthly } from "@/lib/queries";

/** The picture shown when a report is shared. */
export async function GET(_request: Request, { params }: { params: Promise<{ month: string }> }) {
  const { month } = await params;
  const report = await getMonthly(month);
  if (!report) return new Response("Not found", { status: 404 });
  const total = report.found.reduce((sum, { count }) => sum + count, 0);
  const leaders = report.entries.filter((entry, index, all) => all.findIndex(({ type }) => type === entry.type) === index);
  return shareImage({
    title: `The state of AI in ${monthName(month)}`,
    text: `Grew most: ${leaders.map(({ title }) => title).join(" · ")}`,
    label: "Monthly report",
    footer: `${formatNumber(total)} new models, papers and repos`,
  });
}
