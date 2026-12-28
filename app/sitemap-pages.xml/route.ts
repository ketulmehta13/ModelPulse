import { sitemap } from "@/lib/sitemap";

export const dynamic = "force-static";

const PAGES = ["/", "/trending", "/models", "/papers", "/repos", "/compare", "/guide", "/about"];

export const GET = () => sitemap(PAGES.map((path) => ({ path })));
