import { TypePage, typeMetadata } from "@/app/components/type-page";
import type { SearchParams } from "@/lib/filters";

type Props = { searchParams: Promise<SearchParams> };

export const generateMetadata = ({ searchParams }: Props) => typeMetadata("paper", searchParams);

export default function PapersPage({ searchParams }: Props) {
  return <TypePage type="paper" searchParams={searchParams} />;
}
