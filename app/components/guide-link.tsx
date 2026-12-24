import Link from "next/link";
import { textLink } from "../ui";

export function GuideLink() {
  return <Link href="/guide" className={`${textLink} -my-3 inline-block py-3`}>Read the beginner&apos;s guide</Link>;
}
