import { badgeSvg, badgeText } from "@/lib/badge";
import { getBadge } from "@/lib/queries";

/** The image behind README badges. Kept for an hour, because a README can be opened thousands of times. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const badge = await getBadge((await params).slug);
  if (!badge) return new Response("No such item", { status: 404, headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } });
  return new Response(badgeSvg(badgeText(badge)), {
    headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=3600", "X-Content-Type-Options": "nosniff" },
  });
}
