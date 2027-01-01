import { costShareImage } from "@/app/components/share-image";
import { cachedPrices } from "@/lib/cached";
import { findCheaper, parseCost } from "@/lib/cost";

/** The saving as a picture, for previews of a shared result. */
export async function GET(request: Request) {
  const question = parseCost(Object.fromEntries(new URL(request.url).searchParams));
  const result = findCheaper((await cachedPrices()).rows, question);
  const option = result?.options[0];
  if (!option) return new Response("Nothing to show", { status: 404, headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } });
  return costShareImage(result, option, question);
}
