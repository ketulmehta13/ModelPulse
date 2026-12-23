import { ImageResponse } from "next/og";
import type { ItemType } from "@/lib/constants";
import { formatNumber, formatOwners, TYPE_INFO } from "@/lib/display";
import { getItem } from "@/lib/queries";
import { MAIN_METRIC } from "@/lib/scoring";
import { excerpt } from "@/ingest/text";
import type { SlugParams } from "./item-page";

export const shareSize = { width: 1200, height: 630 };

// Share images can't read CSS variables. These are the light theme values from globals.css.
const COLOR = { background: "#fafafa", foreground: "#18181b", muted: "#6b6b74", border: "#e4e4e7", glow: "#ff3b30" };
const TONE: Record<ItemType, string> = { model: "#2563eb", paper: "#7c3aed", repo: "#137a39" };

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
    { ...shareSize, headers: { "cache-control": "public, max-age=3600, s-maxage=86400" } },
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
