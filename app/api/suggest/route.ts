import { parseFilters } from "@/lib/filters";
import { suggestItems } from "@/lib/queries";

/** Suggestions for the search box. Shared caches keep them for ten minutes, so common words skip the database. */
export async function GET(request: Request) {
  const { q } = parseFilters({ q: new URL(request.url).searchParams.get("q") ?? undefined });
  const items = q && q.length > 1 ? await suggestItems(q) : [];
  return Response.json(items, { headers: { "Cache-Control": "public, max-age=60, s-maxage=600" } });
}
