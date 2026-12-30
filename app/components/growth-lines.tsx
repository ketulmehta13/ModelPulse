"use client";

import { useId, useState, type KeyboardEvent, type PointerEvent } from "react";
import { alignLines, axis, RECENT_DAYS, spread } from "@/lib/chart";
import { formatCompact, formatDate, formatNumber } from "@/lib/display";
import type { HistoryPoint } from "@/lib/queries";

/** By place in the address, so a line keeps its colour when a later one is added. */
const LINE = ["text-line-1", "text-line-2", "text-line-3"];

const choice = (on: boolean) =>
  `min-h-11 cursor-pointer rounded-full border px-4 text-sm font-medium transition-colors duration-150 lg:min-h-9 ${
    on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"
  }`;

/** The growth of several repos in one chart. Labels are HTML so they keep their size when the chart shrinks. */
export function GrowthLines({ lines }: { lines: { name: string; points: HistoryPoint[] }[] }) {
  const titleId = useId();
  const [showTotal, setShowTotal] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [active, setActive] = useState<number | null>(null);

  const histories = lines.map((line) => line.points);
  const all = alignLines(histories);
  const recent = alignLines(histories, RECENT_DAYS);
  if (!all) {
    return (
      <p className="text-sm text-muted-foreground">
        The chart needs two days of data. {lines.length > 1 ? "At least one of these repos is new here" : "This repo is new here"}, so come back tomorrow to see the first line.
      </p>
    );
  }
  // The choice appears only when it changes something.
  const canChoose = recent !== null && recent.dates.length < all.dates.length;
  const { dates, total, gained } = canChoose && !showAll ? recent : all;
  const rows = showTotal ? total : gained;

  const { min, max, ticks } = axis(rows.flat());
  const times = dates.map((date) => Date.parse(date));
  const last = dates.length - 1;
  const x = (index: number) => ((times[index]! - times[0]!) / (times[last]! - times[0]!)) * 100;
  const y = (value: number) => 100 - ((value - min) / (max - min)) * 100;
  const marked = active ?? last;
  const labels = spread(rows.map((row) => y(row[last]!)), 9);
  const write = (value: number) => `${!showTotal && value > 0 ? "+" : ""}${formatNumber(value)}`;
  const title = showTotal ? "Total stars" : `New stars since ${formatDate(dates[0]!)}`;

  function follow(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * 100;
    setActive(dates.reduce((best, _, i) => (Math.abs(x(i) - at) < Math.abs(x(best) - at) ? i : best), 0));
  }
  function step(event: KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    setActive(Math.min(last, Math.max(0, marked + move)));
  }

  return (
    <figure aria-labelledby={titleId}>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <div role="group" aria-label="What to show" className="flex gap-2">
          <button type="button" aria-pressed={!showTotal} onClick={() => setShowTotal(false)} className={choice(!showTotal)}>New stars</button>
          <button type="button" aria-pressed={showTotal} onClick={() => setShowTotal(true)} className={choice(showTotal)}>Total stars</button>
        </div>
        {canChoose && (
          <div role="group" aria-label="Period" className="flex gap-2">
            <button type="button" aria-pressed={!showAll} onClick={() => { setShowAll(false); setActive(null); }} className={choice(!showAll)}>{RECENT_DAYS} days</button>
            <button type="button" aria-pressed={showAll} onClick={() => { setShowAll(true); setActive(null); }} className={choice(showAll)}>All</button>
          </div>
        )}
      </div>
      <figcaption className="mt-5 flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
        <span id={titleId} className="font-medium">{title}</span>
        <span className="text-muted-foreground">{formatDate(dates[marked]!)}</span>
      </figcaption>
      {/* The key of the chart, and the values on the marked day. */}
      <ul aria-live="polite" className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        {lines.map(({ name }, i) => (
          <li key={i} className="flex min-w-0 items-center gap-2">
            <span aria-hidden="true" className={`h-0.5 w-4 shrink-0 rounded-full bg-current ${LINE[i]}`} />
            <span className="min-w-0 break-words text-muted-foreground">{name}</span>
            <strong className="font-semibold tabular-nums">{write(rows[i]![marked]!)}</strong>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex gap-3">
        <div aria-hidden="true" className="relative h-56 w-10 shrink-0 text-right text-xs text-muted-foreground tabular-nums sm:h-72">
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(tick)}%` }}>{formatCompact(tick)}</span>
          ))}
        </div>
        <div className="min-w-0 flex-1 pr-1.5 sm:pr-0">
          <div
            className="relative h-56 touch-pan-y sm:h-72"
            role="img"
            aria-label={`${title}. ${lines.map(({ name }, i) => `${name}: ${write(rows[i]![last]!)}`).join(", ")}. Use the left and right arrow keys to read each day.`}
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
              {rows.map((row, i) => (
                <path key={i} className={LINE[i]} d={row.map((value, day) => `${day ? "L" : "M"}${x(day).toFixed(2)} ${y(value).toFixed(2)}`).join("")}
                  fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              ))}
            </svg>
            {rows.map((row, i) => (
              <div key={i} className={`absolute size-2.5 -translate-1/2 rounded-full bg-current ring-2 ring-card ${LINE[i]}`}
                style={{ left: `${x(marked)}%`, top: `${y(row[marked]!)}%` }} />
            ))}
          </div>
          <div aria-hidden="true" className="mt-2 flex justify-between text-xs text-muted-foreground">
            <span>{formatDate(dates[0]!)}</span>
            <span>{formatDate(dates[last]!)}</span>
          </div>
        </div>
        <div aria-hidden="true" className="relative hidden h-72 w-28 shrink-0 text-xs sm:block">
          {lines.map(({ name }, i) => (
            <span key={i} className="absolute inset-x-0 -translate-y-1/2 truncate" style={{ top: `${labels[i]}%` }}>{name}</span>
          ))}
        </div>
      </div>

      <details className="mt-3 text-sm">
        <summary className="-my-3 w-fit cursor-pointer py-3 text-muted-foreground hover:text-foreground">Show as table</summary>
        <div className="mt-2 max-h-60 overflow-auto">
          <table className="w-full text-left tabular-nums">
            <thead className="align-bottom text-muted-foreground">
              <tr>
                <th className="py-1 font-medium">Date</th>
                {lines.map(({ name }, i) => <th key={i} className="py-1 pl-3 text-right font-medium break-words">{name}</th>)}
              </tr>
            </thead>
            <tbody>
              {dates.map((date, day) => (
                <tr key={date} className="border-t border-border">
                  <td className="py-1 whitespace-nowrap">{formatDate(date)}</td>
                  {rows.map((row, i) => <td key={i} className="py-1 pl-3 text-right">{write(row[day]!)}</td>)}
                </tr>
              )).reverse()}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
