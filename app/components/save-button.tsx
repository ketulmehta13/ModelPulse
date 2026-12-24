"use client";

import Link from "next/link";
import { iconButton, secondaryButton } from "../ui";
import { Icon } from "./icons";
import { addSaved, removeSaved, useSaved } from "./use-saved";

/** Saves an item in this browser, or removes it again. An icon on cards, with a word on item pages. */
export function SaveButton({ id, title, wide = false }: { id: string; title: string; wide?: boolean }) {
  const saved = useSaved().includes(id);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={wide ? undefined : `Save ${title}`}
      title={saved ? "Remove from saved" : "Save for later"}
      onClick={() => (saved ? removeSaved([id]) : addSaved([id]))}
      className={wide ? `${secondaryButton} gap-2` : `${iconButton} relative z-1 -my-3 -mr-3 shrink-0`}
    >
      <Icon name="bookmark" className={`size-4.5 ${saved ? "fill-current text-link" : ""}`} />
      {wide && (saved ? "Saved" : "Save")}
    </button>
  );
}

/** The way to the saved list in the header. */
export function SavedLink() {
  const count = useSaved().length;
  return (
    <Link href="/saved" aria-label={count ? `Saved items, ${count}` : "Saved items"} title="Saved items" className={`${iconButton} relative`}>
      <Icon name="bookmark" className="size-4.5" />
      {count > 0 && (
        <span className="absolute top-1 right-0.5 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] leading-4 font-semibold text-primary-foreground lg:-top-0.5 lg:-right-0.5">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
