"use client";

import { comparePath } from "@/lib/compare";
import { SearchBox } from "./search-box";

/** Finds a model by name and opens the comparison with it added. */
export function AddModel({ slugs }: { slugs: string[] }) {
  return (
    <div>
      <label htmlFor="add-model" className="mb-1 block text-sm text-muted-foreground">Add a model</label>
      {/* Emptied once the model is in the table. */}
      <SearchBox key={slugs.join()} id="add-model" placeholder="Type a name, like Qwen"
        pick={{ type: "model", skip: slugs, href: (slug) => comparePath([...slugs, slug]) }} />
    </div>
  );
}
