const BEAT = "h60l12-10 12 10h26l10 9 20-56 22 74 16-27h28l16-13 18 13h60";

/** One line per screen size. Each fits its screen, so the light never runs where nobody can see it. */
const LINES = [
  { width: 600, path: `M0 60${BEAT.repeat(2)}`, className: "h-auto sm:hidden", trace: "[animation-duration:3.2s]" },
  { width: 900, path: `M0 60${BEAT.repeat(3)}`, className: "hidden h-auto sm:block lg:hidden", trace: "[animation-duration:4s]" },
  { width: 1300, path: `M0 60h150${BEAT}h50${BEAT}h50${BEAT}h400`, className: "hidden h-20 lg:block", trace: "" },
];

/** A heart monitor line with a light running along it. Decoration only. */
export function PulseLine({ className = "" }: { className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      {LINES.map(({ width, path, className: size, trace }) => (
        <svg key={width} viewBox={`0 0 ${width} 96`} preserveAspectRatio="xMidYMid slice" className={`pulse-line w-full text-glow ${size}`} fill="none" stroke="currentColor" strokeWidth={width < 900 ? 3 : 2} strokeLinejoin="round">
          <path d={path} opacity="0.3" />
          <path d={path} pathLength="100" className={`pulse-trace ${trace}`} />
        </svg>
      ))}
    </div>
  );
}
