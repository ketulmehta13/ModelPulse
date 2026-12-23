import { createHash } from "node:crypto";
import type { ItemType } from "./constants";

const MAX = 80;

export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX)
    .replace(/-+$/, "");
}

/**
 * Models and repos use "owner/name", papers use title + arXiv id. Repos get a
 * suffix because the same owner/name often exists on Hugging Face and GitHub.
 */
export function slugFor(item: { type: ItemType; sourceId: string; title: string }): string {
  const id = slugify(item.sourceId);
  if (item.type === "repo") return `${id}-repo`;
  if (item.type === "paper") return [slugify(item.title), id].filter(Boolean).join("-");
  return id;
}

/** Stable fallback when another item already owns the plain slug ("a-b/c" vs "a/b-c"). */
export function slugWithHash(slug: string, source: string, sourceId: string): string {
  const hash = createHash("sha256").update(`${source}:${sourceId}`).digest("hex").slice(0, 6);
  return `${slug}-${hash}`;
}
