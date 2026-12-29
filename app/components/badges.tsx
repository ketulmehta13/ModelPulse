import Link from "next/link";
import type { AiTag, ItemType } from "@/lib/constants";
import { tagLabel, tagPath, TYPE_INFO } from "@/lib/display";
import { chip, TYPE_BADGE } from "../ui";
import { Icon } from "./icons";

export function TypeBadge({ type }: { type: ItemType }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${TYPE_BADGE[type]}`}>
      {TYPE_INFO[type].label}
    </span>
  );
}

/** Marks a paper whose code is public. */
function CodeBadge() {
  return (
    <span title="The code for this paper is on GitHub" className={`${chip} min-h-8 gap-1 font-medium text-tone-repo lg:min-h-0`}>
      <Icon name="code" className="size-3" />Code
    </span>
  );
}

/** With `max`, the tags beyond it become a "+2" that names them on hover. `code` puts the "Code" label first. */
export function TagList({ tags, code = false, max = tags.length, className = "" }: { tags: AiTag[]; code?: boolean; max?: number; className?: string }) {
  if (tags.length === 0 && !code) return null;
  const more = tags.slice(max).map(tagLabel).join(", ");
  return (
    <ul aria-label="Tags" className={`flex flex-wrap gap-2 lg:gap-1.5 ${className}`}>
      {code && <li><CodeBadge /></li>}
      {tags.slice(0, max).map((tag) => (
        <li key={tag}>
          <Link href={tagPath(tag)} prefetch={false} className={`${chip} relative min-h-8 hover:text-foreground lg:min-h-0`}>{tagLabel(tag)}</Link>
        </li>
      ))}
      {more && (
        <li>
          <span title={more} className={`${chip} relative min-h-8 lg:min-h-0`}>
            <span aria-hidden="true">+{tags.length - max}</span><span className="sr-only">{more}</span>
          </span>
        </li>
      )}
    </ul>
  );
}
