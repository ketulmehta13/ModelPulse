"use client";

import Link from "next/link";
import { iconButton, secondaryButton } from "../ui";
import { Icon } from "./icons";
import { useJumps } from "./use-follow";
import { addSaved, removeSaved, useSaved } from "./use-saved";

/** Saves an item in this browser, or removes it again. An icon on cards, with a word on item pages. */
export function SaveButton({ id, title, wide = false }: { id: string; title: string; wide?: boolean }) {
  const saved = useSaved().includes(id);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={wide ? undefined : `Save ${title}`}
      title={saved ? "Remove from saved" : "Save, and see when it jumps"}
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
  const saved = useSaved();
  const count = saved.length;
  const jumps = useJumps(saved);
  const name = `Saved items${count ? `, ${count}` : ""}${jumps ? `, ${jumps} jumped since you last looked` : ""}`;
  return (
    <Link href="/saved" aria-label={name} title={jumps ? `${jumps} saved ${jumps === 1 ? "item" : "items"} jumped` : "Saved items"} className={`${iconButton} relative`}>
      <Icon name="bookmark" className="size-4.5" />
      {count > 0 && (
        <span className="absolute top-1 right-0.5 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] leading-4 font-semibold text-primary-foreground lg:-top-0.5 lg:-right-0.5">
          {count > 99 ? "99+" : count}
        </span>
      )}
      {jumps > 0 && <span data-jumped className="absolute bottom-1.5 left-1.5 size-2.5 rounded-full border-2 border-background bg-glow lg:bottom-0.5 lg:left-0.5" aria-hidden="true" />}
    </Link>
  );
}
