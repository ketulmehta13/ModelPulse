"use client";

import { comparePath, type ComparedType } from "@/lib/compare";
import { SearchBox } from "./search-box";

const EXAMPLE: Record<ComparedType, string> = { model: "Type a name, like Qwen", repo: "Type a name, like LangChain" };

/** Finds a model or repo by name and opens the comparison with it added. */
export function AddItem({ slugs, type = "model" }: { slugs: string[]; type?: ComparedType }) {
  return (
    <div>
      <label htmlFor="add-item" className="mb-1 block text-sm text-muted-foreground">Add a {type}</label>
      {/* Emptied once the item is in the table. */}
      <SearchBox key={slugs.join()} id="add-item" placeholder={EXAMPLE[type]}
        pick={{ type, skip: slugs, href: (slug) => comparePath([...slugs, slug], type) }} />
    </div>
  );
}
