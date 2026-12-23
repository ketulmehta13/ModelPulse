import { shareImage, shareSize } from "./components/share-image";

export const alt = "ModelPulse: what's new and trending in AI";
export const size = shareSize;
export const contentType = "image/png";

export default function Image() {
  return shareImage({
    title: "What's trending in AI",
    text: "New models, papers and repos, ranked by real growth and explained in plain English.",
    footer: "Data from Hugging Face, arXiv and GitHub",
  });
}
