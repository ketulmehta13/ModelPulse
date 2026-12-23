import { getDigestWeeks } from "@/lib/queries";
import { sitemap } from "@/lib/sitemap";
import { weekPath } from "@/lib/week";

export const dynamic = "force-static";
export const revalidate = 3600;

export async function GET() {
  return sitemap((await getDigestWeeks()).map(({ week, updatedAt }) => ({ path: weekPath(week), lastModified: updatedAt })));
}
