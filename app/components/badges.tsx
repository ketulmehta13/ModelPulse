import Link from "next/link";
import type { AiTag, ItemType } from "@/lib/constants";
import { tagLabel, tagPath, TYPE_INFO } from "@/lib/display";
import { chip, TYPE_BADGE } from "../ui";

export function TypeBadge({ type }: { type: ItemType }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${TYPE_BADGE[type]}`}>
      {TYPE_INFO[type].label}
    </span>
  );
}

export function TagList({ tags, className = "" }: { tags: AiTag[]; className?: string }) {
  if (tags.length === 0) return null;
  return (
    <ul aria-label="Tags" className={`flex flex-wrap gap-2 lg:gap-1.5 ${className}`}>
      {tags.map((tag) => (
        <li key={tag}>
          <Link href={tagPath(tag)} prefetch={false} className={`${chip} min-h-8 hover:text-foreground lg:min-h-0`}>{tagLabel(tag)}</Link>
        </li>
      ))}
    </ul>
  );
}
