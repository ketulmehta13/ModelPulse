/** Public address of the site. Separate from env() so static pages build without a database setting. */
export function siteUrl(path = ""): string {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const base = process.env.SITE_URL || (vercel ? `https://${vercel}` : "http://localhost:3000");
  return base.replace(/\/+$/, "") + path;
}

/** Only the production site may be indexed: never previews or local builds. */
export const isLive = () => process.env.VERCEL_ENV === "production";
