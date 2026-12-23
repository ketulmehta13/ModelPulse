import { TypePage, typeMetadata } from "@/app/components/type-page";
import type { SearchParams } from "@/lib/filters";

export const metadata = typeMetadata("repo");

export default function ReposPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <TypePage type="repo" searchParams={searchParams} />;
}
