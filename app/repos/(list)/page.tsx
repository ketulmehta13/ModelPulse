import { TypePage, typeMetadata } from "@/app/components/type-page";
import type { SearchParams } from "@/lib/filters";

type Props = { searchParams: Promise<SearchParams> };

export const generateMetadata = ({ searchParams }: Props) => typeMetadata("repo", searchParams);

export default function ReposPage({ searchParams }: Props) {
  return <TypePage type="repo" searchParams={searchParams} />;
}
