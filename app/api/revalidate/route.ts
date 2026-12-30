import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { FEEDS, feedPath } from "@/lib/feed";
import { SITEMAPS } from "@/lib/sitemap";

const digest = (text: string) => createHash("sha256").update(text).digest();

/** Called by ingest when it finishes. Scores move on every run, so every page is refreshed on its next visit. */
export function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  const sent = request.headers.get("authorization") ?? "";
  // Hashing gives both sides the same length, which the constant-time comparison needs.
  if (!secret || !timingSafeEqual(digest(sent), digest(`Bearer ${secret}`))) {
    return Response.json({ error: "Not allowed" }, { status: 401 });
  }
  revalidatePath("/", "layout");
  for (const path of [...SITEMAPS, ...FEEDS.map(({ file }) => feedPath(file))]) revalidatePath(path);
  return Response.json({ refreshed: true });
}
