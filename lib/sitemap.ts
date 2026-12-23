import { siteUrl } from "./site";

const HEADER = '<?xml version="1.0" encoding="UTF-8"?>';
const NAMESPACE = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export interface SitemapEntry {
  path: string;
  lastModified?: Date;
}

const list = (tag: "url" | "sitemap", entries: SitemapEntry[]) =>
  entries.map(({ path, lastModified }) =>
    `<${tag}><loc>${escapeXml(siteUrl(path))}</loc>${lastModified ? `<lastmod>${lastModified.toISOString()}</lastmod>` : ""}</${tag}>`,
  ).join("\n");

const xml = (body: string) =>
  new Response(`${HEADER}\n${body}\n`, { headers: { "content-type": "application/xml; charset=utf-8" } });

export const sitemap = (entries: SitemapEntry[]) => xml(`<urlset ${NAMESPACE}>\n${list("url", entries)}\n</urlset>`);
export const sitemapIndex = (entries: SitemapEntry[]) =>
  xml(`<sitemapindex ${NAMESPACE}>\n${list("sitemap", entries)}\n</sitemapindex>`);

/** Listed in /sitemap.xml and refreshed after each ingest. */
export const SITEMAPS = ["/sitemap-pages.xml", "/sitemap-items.xml", "/sitemap-tags.xml", "/sitemap-weekly.xml"];
