import { TypePage, typeMetadata } from "@/app/components/type-page";
import type { SearchParams } from "@/lib/filters";

type Props = { searchParams: Promise<SearchParams> };

export const generateMetadata = ({ searchParams }: Props) => typeMetadata("model", searchParams);

export default function ModelsPage({ searchParams }: Props) {
  return <TypePage type="model" searchParams={searchParams} />;
}
