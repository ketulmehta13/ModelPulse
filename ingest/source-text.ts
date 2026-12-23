import type { ItemType } from "../lib/constants";
import { env } from "../lib/env";
import { fetchOnce, HttpError, huggingfaceHeaders, withRetry } from "../lib/http";

const MAX_CHARS = 12_000;

/** README markdown without the parts that say nothing about the project: settings, code, images, badges, HTML. */
export function readmeText(markdown: string): string {
  return markdown
    .replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---\r?\n/, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^(```|~~~)[\s\S]*?^\1.*$/gm, "")
    .replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<\/?[a-z][^>]*>/gi, " ")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function readme(url: string, headers: Record<string, string>): Promise<string> {
  try {
    return readmeText(await (await withRetry(() => fetchOnce(url, headers), { retries: 1 })).text());
  } catch (error) {
    // No README, or a gated one we may not read. Anything else is worth another try later.
    const rateLimited = error instanceof HttpError && error.retryAfterMs !== undefined;
    if (error instanceof HttpError && !rateLimited && [401, 403, 404].includes(error.status)) return "";
    throw error;
  }
}

type TextItem = { type: ItemType; sourceId: string; description: string; abstract?: string | null };

/** What the item's own source says about it: the abstract, or the description plus the README. */
export async function sourceText({ type, sourceId, description, abstract }: TextItem): Promise<string> {
  if (type === "paper") return abstract ?? description;
  const path = sourceId.split("/").map(encodeURIComponent).join("/");
  const token = env().GH_SEARCH_TOKEN;
  const body = type === "model"
    ? await readme(`https://huggingface.co/${path}/raw/main/README.md`, huggingfaceHeaders())
    : await readme(`https://api.github.com/repos/${path}/readme`, {
      accept: "application/vnd.github.raw+json",
      "x-github-api-version": "2022-11-28",
      ...(token && { authorization: `Bearer ${token}` }),
    });
  return `${description}\n\n${body}`.trim().slice(0, MAX_CHARS);
}
