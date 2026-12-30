import { FRAMEWORKS, frameworkPath, languagePath, LANGUAGES } from "@/lib/frameworks";
import { sitemap } from "@/lib/sitemap";

export const dynamic = "force-static";

const PAGES = [
  "/", "/trending", "/models", "/papers", "/repos", "/frameworks", "/spotted", "/compare", "/compare/repos", "/guide", "/about",
  ...FRAMEWORKS.map(({ id }) => frameworkPath(id)), ...LANGUAGES.map(({ id }) => languagePath(id)),
];

export const GET = () => sitemap(PAGES.map((path) => ({ path })));
