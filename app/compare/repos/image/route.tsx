import { alignLines, RECENT_DAYS } from "@/lib/chart";
import { parseCompared, shortNames } from "@/lib/compare";
import { getCompared, getHistory } from "@/lib/queries";
import { growthShareImage } from "@/app/components/share-image";

/** The chart of a comparison as a picture: for link previews, and to download. */
export async function GET(request: Request) {
  const repos = await getCompared(parseCompared(new URL(request.url).searchParams.get("r") ?? undefined), "repo");
  const lines = repos.length > 1 ? await Promise.all(repos.map(({ id }) => getHistory({ id, type: "repo" }))) : [];
  const chart = alignLines(lines, RECENT_DAYS) ?? alignLines(lines);
  if (!chart) return new Response("Nothing to compare", { status: 404, headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } });
  return growthShareImage(shortNames(repos), chart);
}
