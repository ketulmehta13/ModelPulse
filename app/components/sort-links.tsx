import Link from "next/link";

/** Switches a list between the fastest growing and the newest. */
export function SortLinks({ path, newest }: { path: string; newest: boolean }) {
  const options = [
    { label: "Trending", href: path, active: !newest },
    { label: "Newest", href: `${path}?sort=new`, active: newest },
  ];
  return (
    <nav aria-label="Sort" className="mb-6 flex gap-6 border-b border-border text-sm font-medium">
      {options.map(({ label, href, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "true" : undefined}
          className={`-mb-px inline-flex min-h-11 items-center border-b-2 transition-colors duration-150 hover:text-foreground ${
            active ? "border-glow text-foreground" : "border-transparent text-muted-foreground"
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
