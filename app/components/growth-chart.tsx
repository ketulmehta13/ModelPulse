"use client";

import { useId, useState, type KeyboardEvent, type PointerEvent } from "react";
import { axis } from "@/lib/chart";
import { DAY_MS, type ItemType } from "@/lib/constants";
import { formatCompact, formatDate, formatNumber } from "@/lib/display";
import { formatUsd } from "@/lib/prices";
import type { HistoryPoint } from "@/lib/queries";

const TONE: Record<ItemType, string> = { model: "text-tone-model", paper: "text-tone-paper", repo: "text-tone-repo" };

const RECENT_DAYS = 30;

/**
 * One line, one axis. Labels are HTML so they keep their size when the chart shrinks.
 * `money`: a price in dollars that stays the same until the next point, drawn as steps from zero.
 */
export function GrowthChart({ points: all, type, metric, money = false }: { points: HistoryPoint[]; type: ItemType; metric: string; money?: boolean }) {
  const titleId = useId();
  const [active, setActive] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);

  const recentFrom = Date.parse(all.at(-1)!.date) - RECENT_DAYS * DAY_MS;
  const recent = all.filter((point) => Date.parse(point.date) >= recentFrom);
  // The choice appears only when it changes something. After a long gap one point is left, which makes no line.
  const canChoose = !money && recent.length > 1 && recent.length < all.length;
  const points = canChoose && !showAll ? recent : all;

  const { min, max, ticks } = money ? axis([0, ...points.map((point) => point.value)], 3, 1e-6) : axis(points.map((point) => point.value));
  const format = money ? formatUsd : formatNumber;
  const times = points.map((point) => Date.parse(point.date));
  const start = times[0]!;
  const span = times.at(-1)! - start || 1;
  const x = (index: number) => ((times[index]! - start) / span) * 100;
  const y = (value: number) => 100 - ((value - min) / (max - min)) * 100;
  const line = points.map((point, i) => `${i ? (money ? `H${x(i).toFixed(2)}L` : "L") : "M"}${x(i).toFixed(2)} ${y(point.value).toFixed(2)}`).join("");
  const last = points.length - 1;
  const marked = active ?? last;
  const point = points[marked]!;

  function follow(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * 100;
    setActive(points.reduce((best, _, i) => (Math.abs(x(i) - at) < Math.abs(x(best) - at) ? i : best), 0));
  }
  function step(event: KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    setActive(Math.min(last, Math.max(0, marked + move)));
  }

  return (
    <figure aria-labelledby={titleId}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
        <span id={titleId} className="font-medium">{metric} over time</span>
        <span className="text-muted-foreground" aria-live="polite">
          {formatDate(point.date)}: <strong className="font-semibold text-foreground">{format(point.value)}</strong>
        </span>
      </figcaption>
      {canChoose && (
        <div role="group" aria-label="Period" className="mt-3 flex gap-2">
          {[{ label: "30 days", value: false }, { label: "All", value: true }].map(({ label, value }) => (
            <button
              key={label}
              type="button"
              aria-pressed={showAll === value}
              onClick={() => { setShowAll(value); setActive(null); }}
              className={`min-h-11 cursor-pointer rounded-full border px-4 text-sm font-medium transition-colors duration-150 lg:min-h-9 ${
                showAll === value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="mt-4 flex gap-3">
        <div aria-hidden="true" className="relative h-44 w-10 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(tick)}%` }}>{money ? formatUsd(tick) : formatCompact(tick)}</span>
          ))}
        </div>
        <div className="min-w-0 flex-1 pr-1.5">
          <div
            className={`relative h-44 touch-pan-y ${TONE[type]}`}
            role="img"
            aria-label={`${metric} went from ${format(points[0]!.value)} on ${formatDate(points[0]!.date)} to ${format(points[last]!.value)} on ${formatDate(points[last]!.date)}. Use the left and right arrow keys to read each ${money ? "price" : "day"}.`}
            tabIndex={0}
            onPointerMove={follow}
            onPointerDown={follow}
            onPointerLeave={() => setActive(null)}
            onBlur={() => setActive(null)}
            onKeyDown={step}
          >
            {ticks.map((tick) => (
              <div key={tick} className="absolute inset-x-0 border-t border-border" style={{ top: `${y(tick)}%` }} />
            ))}
            {active !== null && <div className="absolute inset-y-0 border-l border-muted-foreground" style={{ left: `${x(marked)}%` }} />}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
              <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <div
              className="absolute size-2.5 -translate-1/2 rounded-full bg-current ring-2 ring-card"
              style={{ left: `${x(marked)}%`, top: `${y(point.value)}%` }}
            />
          </div>
          <div aria-hidden="true" className="mt-2 flex justify-between text-xs text-muted-foreground">
            <span>{formatDate(points[0]!.date)}</span>
            <span>{formatDate(points[last]!.date)}</span>
          </div>
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="-my-3 w-fit cursor-pointer py-3 text-muted-foreground hover:text-foreground">Show as table</summary>
        <div className="mt-2 max-h-60 overflow-y-auto">
          <table className="w-full text-left tabular-nums">
            <thead className="text-muted-foreground">
              <tr><th className="py-1 font-medium">Date</th><th className="py-1 text-right font-medium">{metric}</th></tr>
            </thead>
            <tbody>
              {points.toReversed().map((row) => (
                <tr key={row.date} className="border-t border-border">
                  <td className="py-1">{formatDate(row.date)}</td>
                  <td className="py-1 text-right">{format(row.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
