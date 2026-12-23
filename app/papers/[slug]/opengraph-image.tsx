import type { SlugParams } from "@/app/components/item-page";
import { itemShareImage, shareSize } from "@/app/components/share-image";

export const alt = "Summary card on ModelPulse";
export const size = shareSize;
export const contentType = "image/png";

export default function Image({ params }: SlugParams) {
  return itemShareImage("paper", params);
}
