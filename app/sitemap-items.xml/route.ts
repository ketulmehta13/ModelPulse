import { itemPath } from "@/lib/display";
import { getIndexableItems } from "@/lib/queries";
import { sitemap } from "@/lib/sitemap";

export const dynamic = "force-static";
export const revalidate = 3600;

export async function GET() {
  const items = await getIndexableItems();
  return sitemap(items.map((item) => ({ path: itemPath(item), lastModified: item.ai?.generatedAt })));
}
