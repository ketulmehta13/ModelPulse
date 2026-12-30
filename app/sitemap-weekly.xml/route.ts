import { monthPath } from "@/lib/month";
import { getDigestWeeks, getMonths } from "@/lib/queries";
import { sitemap } from "@/lib/sitemap";
import { weekPath } from "@/lib/week";

export const dynamic = "force-static";
export const revalidate = 3600;

export async function GET() {
  const [weeks, months] = await Promise.all([getDigestWeeks(), getMonths()]);
  return sitemap([
    ...weeks.map(({ week, updatedAt }) => ({ path: weekPath(week), lastModified: updatedAt })),
    ...months.map(({ month, updatedAt }) => ({ path: monthPath(month), lastModified: updatedAt })),
  ]);
}
