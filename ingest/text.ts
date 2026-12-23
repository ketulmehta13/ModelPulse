import { DESCRIPTION_MAX } from "../lib/constants";

export const squash = (text: string) => text.replace(/\s+/g, " ").trim();

const ARXIV_ID = /(?:arxiv(?:\.org\/(?:abs|pdf|html)\/|:\s*)(\d{4}\.\d{4,5}))|(?<![\d.])(\d{2}(?:0[1-9]|1[0-2])\.\d{5})(?![\d.]*\d)/gi;

/** arXiv ids in free text: links, "arXiv:2401.12345", or a bare id with a possible year and month. */
export function findArxivIds(text: string): string[] {
  return [...new Set([...text.matchAll(ARXIV_ID)].map((match) => (match[1] ?? match[2])!))];
}

/** Collapses whitespace and cuts at a word boundary. */
export function excerpt(text: string, max = DESCRIPTION_MAX): string {
  const clean = squash(text);
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
