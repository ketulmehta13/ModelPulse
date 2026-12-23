import { TypePage, typeMetadata } from "@/app/components/type-page";
import type { SearchParams } from "@/lib/filters";

export const metadata = typeMetadata("paper");

export default function PapersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <TypePage type="paper" searchParams={searchParams} />;
}
