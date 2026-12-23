import { tagPath } from "@/lib/display";
import { getTagCounts } from "@/lib/queries";
import { sitemap } from "@/lib/sitemap";

export const dynamic = "force-static";
export const revalidate = 3600;

export async function GET() {
  return sitemap((await getTagCounts()).map(({ tag }) => ({ path: tagPath(tag) })));
}
