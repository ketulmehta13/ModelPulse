import { BEST_LISTS, bestPath } from "@/lib/best";
import { FRAMEWORK_PAIRS, pairPath } from "@/lib/framework-pairs";
import { FRAMEWORKS, frameworkPath, languagePath, LANGUAGES } from "@/lib/frameworks";
import { sitemap } from "@/lib/sitemap";

export const dynamic = "force-static";

const PAGES = [
  "/", "/trending", "/models", "/papers", "/repos", "/frameworks", "/spotted", "/compare", "/compare/repos", "/compare/frameworks", "/best", "/rss", "/prices", "/cost", "/stack", "/ask", "/guide", "/about",
  ...FRAMEWORK_PAIRS.map(pairPath), ...BEST_LISTS.map(({ id }) => bestPath(id)),
  ...FRAMEWORKS.map(({ id }) => frameworkPath(id)), ...LANGUAGES.map(({ id }) => languagePath(id)),
];

export const GET = () => sitemap(PAGES.map((path) => ({ path })));
