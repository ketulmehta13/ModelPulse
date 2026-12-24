import { pageMetadata } from "@/lib/seo";
import { pageTitle } from "../ui";
import { SavedItems } from "./saved-items";

export const metadata = pageMetadata({
  title: "Saved items | ModelPulse",
  description: "The AI models, papers and repos you saved in this browser.",
  path: "/saved",
  indexable: false,
});

export default function SavedPage() {
  return (
    <div className="py-8 sm:py-10">
      <h1 className={pageTitle}>Saved</h1>
      <SavedItems />
    </div>
  );
}
