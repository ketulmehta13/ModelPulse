import { siteUrl } from "@/lib/site";

export const dynamic = "force-static";

const PAGES = ["/", "/trending", "/models", "/papers", "/repos", "/about"];

export function GET() {
  const urls = PAGES.map((path) => `  <url><loc>${siteUrl(path)}</loc></url>`).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8" } });
}
