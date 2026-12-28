import type { ItemType } from "./constants";
import { formatCompact, itemPath, metricWord, TYPE_INFO } from "./display";
import { siteUrl } from "./site";

export interface BadgeData {
  type: ItemType;
  /** Place among trending items of its type, 1 being the top. Missing for items that left the lists. */
  rank?: number;
  delta7d: number;
  metric: number;
}

/** Below this place a rank says little, so the badge shows growth instead. */
const LAST_RANK = 100;

export function badgeText({ type, rank, delta7d, metric }: BadgeData): string {
  if (rank && rank <= LAST_RANK && delta7d > 0) return `#${rank} trending ${TYPE_INFO[type].label.toLowerCase()}`;
  if (delta7d > 0) return `+${formatCompact(delta7d)} ${metricWord(type, delta7d)} this week`;
  return `${formatCompact(metric)} ${metricWord(type, metric)}`;
}

const NAME = "ModelPulse";
const NAME_WIDTH = 100;

/** A README badge. `text` must be plain words and numbers of our own, never text from a source: it is not escaped. */
export function badgeSvg(text: string): string {
  // Fonts differ between computers. textLength fits the words into the space measured here.
  const textWidth = Math.round(text.length * 6.7);
  const width = NAME_WIDTH + textWidth + 20;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="28" role="img" aria-label="${NAME}: ${text}">
<title>${NAME}: ${text}</title>
<clipPath id="r"><rect width="${width}" height="28" rx="6"/></clipPath>
<g clip-path="url(#r)"><path fill="#1c1c1f" d="M0 0h${NAME_WIDTH}v28H0z"/><path fill="#bd1c17" d="M${NAME_WIDTH} 0h${width - NAME_WIDTH}v28H${NAME_WIDTH}z"/></g>
<path d="M8 14.5h3l2-5 3 9 2-4h3" fill="none" stroke="#ff6b61" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>
<g fill="#fff" font-family="Verdana,DejaVu Sans,Geneva,sans-serif" font-size="11"><text x="27" y="18" textLength="66">${NAME}</text><text x="${NAME_WIDTH + 10}" y="18" textLength="${textWidth}">${text}</text></g>
</svg>`;
}

type Target = { type: ItemType; slug: string };
export const badgePath = ({ slug }: Target) => `/badge/${slug}`;
/** What an owner pastes into a README: the badge, linked to the item's page. */
export const badgeMarkdown = (item: Target) => `[![Trending on ${NAME}](${siteUrl(badgePath(item))})](${siteUrl(itemPath(item))})`;
