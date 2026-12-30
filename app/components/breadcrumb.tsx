import Link from "next/link";
import { breadcrumbs } from "@/lib/seo";
import { JsonLd } from "./json-ld";

const step = "-my-3 inline-block py-3 hover:text-foreground";

/** The path to this page, for visitors and for search engines. The last step is the page itself. */
export function Breadcrumb({ steps }: { steps: [name: string, path: string][] }) {
  const parents: [string, string][] = [["Home", "/"], ...steps.slice(0, -1)];
  return (
    <>
      <JsonLd data={breadcrumbs(...steps)} />
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <ol className="flex min-w-0 gap-2">
          {parents.map(([name, path]) => (
            <li key={path} className="flex shrink-0 gap-2"><Link href={path} className={step}>{name}</Link><span aria-hidden="true">/</span></li>
          ))}
          <li aria-current="page" className="truncate">{steps.at(-1)![0]}</li>
        </ol>
      </nav>
    </>
  );
}
