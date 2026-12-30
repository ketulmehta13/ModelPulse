import Link from "next/link";
import { pairName, pairPath, type FrameworkPair } from "@/lib/framework-pairs";
import { card } from "../ui";

/** Links to comparisons, each with the start of its answer. */
export function PairLinks({ pairs }: { pairs: FrameworkPair[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {pairs.map((pair) => (
        <li key={pairPath(pair)} className={`${card} relative p-5`}>
          <h3 className="font-semibold break-words">
            <Link href={pairPath(pair)} prefetch={false} className="after:absolute after:inset-0 hover:text-link">{pairName(pair)}</Link>
          </h3>
          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{pair.answer}</p>
        </li>
      ))}
    </ul>
  );
}
