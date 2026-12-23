/** Public address of the site. Separate from env() so static pages build without a database setting. */
export const siteUrl = (path = "") =>
  (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, "") + path;
