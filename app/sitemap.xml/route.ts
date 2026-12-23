import { sitemapIndex, SITEMAPS } from "@/lib/sitemap";

export const dynamic = "force-static";

export const GET = () => sitemapIndex(SITEMAPS.map((path) => ({ path })));
