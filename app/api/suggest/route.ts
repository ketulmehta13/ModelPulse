import { parseFilters } from "@/lib/filters";
import { suggestItems } from "@/lib/queries";

/** Suggestions for the search box. Shared caches keep them for ten minutes, so common words skip the database. */
export async function GET(request: Request) {
  const { q, type } = parseFilters(Object.fromEntries(new URL(request.url).searchParams));
  const items = q && q.length > 1 ? await suggestItems(q, { type }) : [];
  return Response.json(items, { headers: { "Cache-Control": "public, max-age=60, s-maxage=600" } });
}
