import { TypePage, typeMetadata } from "@/app/components/type-page";
import type { SearchParams } from "@/lib/filters";

export const metadata = typeMetadata("model");

export default function ModelsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <TypePage type="model" searchParams={searchParams} />;
}
