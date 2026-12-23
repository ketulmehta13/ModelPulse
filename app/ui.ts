import type { ItemType } from "@/lib/constants";

/** Shared class names. Colours come only from the tokens in globals.css. */
const button =
  "inline-flex min-h-10 items-center rounded-card border px-4 text-sm font-medium transition-colors duration-150";
export const primaryButton = `${button} border-primary bg-primary text-primary-foreground hover:bg-primary/90`;
export const secondaryButton = `${button} border-border bg-card text-card-foreground hover:bg-muted`;

export const card =
  "rounded-card border border-border bg-card text-card-foreground shadow-surface transition-[box-shadow,border-color] duration-150 hover:border-primary/30 hover:shadow-float";
export const chip = "rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground";

export const TYPE_BADGE: Record<ItemType, { label: string; className: string }> = {
  model: { label: "Model", className: "bg-tone-model/10 text-tone-model" },
  paper: { label: "Paper", className: "bg-tone-paper/10 text-tone-paper" },
  repo: { label: "Repo", className: "bg-tone-repo/10 text-tone-repo" },
};
