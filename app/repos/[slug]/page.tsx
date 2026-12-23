import { ItemPage, itemMetadata, type SlugParams } from "@/app/components/item-page";

// Built on the first visit, then refreshed at most once an hour.
export const revalidate = 3600;
export const generateStaticParams = () => [];

export const generateMetadata = ({ params }: SlugParams) => itemMetadata("repo", params);

export default function RepoPage({ params }: SlugParams) {
  return <ItemPage type="repo" params={params} />;
}
