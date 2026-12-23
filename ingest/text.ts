import { DESCRIPTION_MAX } from "../lib/constants";

export const squash = (text: string) => text.replace(/\s+/g, " ").trim();

/** Collapses whitespace and cuts at a word boundary. */
export function excerpt(text: string, max = DESCRIPTION_MAX): string {
  const clean = squash(text);
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
