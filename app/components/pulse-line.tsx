const BEAT = "h60l12-10 12 10h26l10 9 20-56 22 74 16-27h28l16-13 18 13h60";

/** A heart monitor line with a light running along it. Decoration only. */
export function PulseLine({ className = "" }: { className?: string }) {
  const path = `M0 60h150${BEAT}h50${BEAT}h50${BEAT}h400`;
  return (
    <svg viewBox="0 0 1300 96" preserveAspectRatio="xMidYMid slice" className={`pulse-line h-16 w-full text-glow sm:h-20 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d={path} opacity="0.22" />
      <path d={path} pathLength="100" className="pulse-trace" />
    </svg>
  );
}
