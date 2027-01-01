import { ImageResponse } from "next/og";
import { axis, type Lines } from "@/lib/chart";
import { LIGHT_THEME } from "@/app/theme";
import type { ItemType } from "@/lib/constants";
import type { CostQuestion, CostResult, Option } from "@/lib/cost";
import { formatCompact, formatDate, formatNumber, formatOwners, TYPE_INFO } from "@/lib/display";
import { formatUsd } from "@/lib/prices";
import { getItem } from "@/lib/queries";
import { MAIN_METRIC } from "@/lib/scoring";
import { excerpt } from "@/ingest/text";
import type { SlugParams } from "./item-page";

export const shareSize = { width: 1200, height: 630 };

// Share images can't read CSS variables. These are the values from globals.css.
const LIGHT = {
  color: { background: "#fafafa", foreground: "#18181b", muted: "#6b6b74", border: "#e4e4e7", glow: "#ff3b30", chart: "#ffffff" },
  tone: { model: "#2563eb", paper: "#7c3aed", repo: "#137a39" },
  line: ["#2a78d6", "#d9541e", "#0f9a69"],
};
const DARK: typeof LIGHT = {
  color: { background: "#0b0b0c", foreground: "#ededef", muted: "#a1a1aa", border: "#2a2a2e", glow: "#ff453a", chart: "#161618" },
  tone: { model: "#60a5fa", paper: "#a78bfa", repo: "#4ade80" },
  line: ["#3987e5", "#d95926", "#199e70"],
};
const { color: COLOR, tone: TONE, line: LINE } = LIGHT_THEME ? LIGHT : DARK;
const CACHED = { "cache-control": "public, max-age=3600, s-maxage=86400" };

export function shareImage({ title, text, label, tone = COLOR.muted, footer }: {
  title: string; text: string; label?: string; tone?: string; footer?: string;
}) {
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: 72, background: COLOR.background, color: COLOR.foreground }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 32 }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ width: 20, height: 20, borderRadius: 10, marginRight: 16, background: COLOR.glow }} />
          ModelPulse
        </div>
        {label && <div style={{ display: "flex", color: tone }}>{label}</div>}
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: title.length > 50 ? 52 : 68, lineHeight: 1.15, letterSpacing: -1.5, wordBreak: "break-word" }}>
          {excerpt(title, 110)}
        </div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 30, lineHeight: 1.4, color: COLOR.muted }}>{excerpt(text, 170)}</div>
      </div>
      <div style={{ display: "flex", paddingTop: 24, borderTop: `2px solid ${COLOR.border}`, fontSize: 26, color: COLOR.muted }}>
        {footer ?? "AI models, papers and repos, explained in plain English"}
      </div>
    </div>,
    { ...shareSize, headers: CACHED },
  );
}

const CHART = { width: 960, height: 290 };

/** New stars of several repos in one chart. */
export function growthShareImage(names: string[], { dates, gained }: Lines) {
  const { min, max, ticks } = axis(gained.flat());
  const times = dates.map((date) => Date.parse(date));
  const x = (day: number) => ((times[day]! - times[0]!) / (times.at(-1)! - times[0]!)) * CHART.width;
  const y = (value: number) => (1 - (value - min) / (max - min)) * CHART.height;
  const title = excerpt(names.join(" vs "), 80);
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: "44px 60px", background: COLOR.chart, color: COLOR.foreground }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26 }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ width: 16, height: 16, borderRadius: 8, marginRight: 12, background: COLOR.glow }} />
          ModelPulse
        </div>
        <div style={{ display: "flex", color: COLOR.muted }}>{`New GitHub stars since ${formatDate(dates[0]!)}`}</div>
      </div>
      <div style={{ display: "flex", fontSize: title.length > 34 ? 38 : 52, lineHeight: 1.15, letterSpacing: -1, wordBreak: "break-word" }}>{title}</div>
      <div style={{ display: "flex" }}>
        <div style={{ display: "flex", position: "relative", width: 90, height: CHART.height, fontSize: 20, color: COLOR.muted }}>
          {ticks.map((tick) => <div key={tick} style={{ display: "flex", position: "absolute", right: 16, top: y(tick) - 14 }}>{formatCompact(tick)}</div>)}
        </div>
        <svg width={CHART.width + 20} height={CHART.height + 16} viewBox={`0 -8 ${CHART.width + 20} ${CHART.height + 16}`} style={{ marginTop: -8 }}>
          {ticks.map((tick) => <path key={tick} d={`M0 ${y(tick)}H${CHART.width}`} stroke={COLOR.border} strokeWidth="2" />)}
          {gained.map((row, i) => (
            <path key={i} d={row.map((value, day) => `${day ? "L" : "M"}${x(day).toFixed(1)} ${y(value).toFixed(1)}`).join("")}
              fill="none" stroke={LINE[i]} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {gained.map((row, i) => <circle key={i} cx={CHART.width} cy={y(row.at(-1)!)} r="8" fill={LINE[i]} stroke={COLOR.chart} strokeWidth="3" />)}
        </svg>
      </div>
      <div style={{ display: "flex", fontSize: 26 }}>
        {names.map((name, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", marginRight: 44 }}>
            <div style={{ width: 28, height: 6, borderRadius: 3, marginRight: 12, background: LINE[i] }} />
            <div style={{ display: "flex", marginRight: 10, color: COLOR.muted }}>{excerpt(name, 20)}</div>
            <div style={{ display: "flex" }}>{`${gained[i]!.at(-1)! > 0 ? "+" : ""}${formatNumber(gained[i]!.at(-1)!)}`}</div>
          </div>
        ))}
      </div>
    </div>,
    { ...shareSize, headers: CACHED },
  );
}

/** What someone could save by using another model: two bars, the longer one is today's. */
export function costShareImage({ row, cost }: CostResult, option: Option, { answers, job }: CostQuestion) {
  const bars = [
    { name: row.name, cost, color: COLOR.muted },
    { name: option.row.name, cost: option.cost, color: LINE[2] },
  ];
  const title = `Save ${formatUsd(option.saving)} a month on AI`;
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: "56px 72px", background: COLOR.background, color: COLOR.foreground }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 30 }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ width: 20, height: 20, borderRadius: 10, marginRight: 16, background: COLOR.glow }} />
          ModelPulse
        </div>
        <div style={{ display: "flex", color: COLOR.muted }}>{job.label}</div>
      </div>
      <div style={{ display: "flex", fontSize: title.length > 32 ? 60 : 72, letterSpacing: -2 }}>{title}</div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        {bars.map(({ name, cost: price, color }, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", marginTop: i ? 30 : 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 32 }}>
              <div style={{ display: "flex" }}>{excerpt(name, 42)}</div>
              <div style={{ display: "flex" }}>{`${formatUsd(price)} a month`}</div>
            </div>
            <div style={{ display: "flex", marginTop: 12, width: Math.max(1056 * (price / cost), 10), height: 28, borderRadius: 6, background: color }} />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", paddingTop: 22, borderTop: `2px solid ${COLOR.border}`, fontSize: 26, color: COLOR.muted }}>
        {`Estimate for ${formatNumber(answers)} ${answers === 1 ? "answer" : "answers"} a month. Are you paying too much?`}
      </div>
    </div>,
    { ...shareSize, headers: CACHED },
  );
}

/** The picture shown when an item's page is shared. */
export async function itemShareImage(type: ItemType, params: SlugParams["params"]) {
  const item = await getItem(type, (await params).slug);
  if (!item) return new Response("Not found", { status: 404 });
  const { label, metric } = TYPE_INFO[type];
  const owners = formatOwners(item.orgOrAuthors.slice());
  return shareImage({
    title: item.title,
    text: item.ai?.summary ?? item.description,
    label,
    tone: TONE[type],
    footer: [owners && `By ${excerpt(owners, 50)}`, `${formatNumber(item.metrics?.[MAIN_METRIC[type]] ?? 0)} ${metric.toLowerCase()}`].filter(Boolean).join(" · "),
  });
}
