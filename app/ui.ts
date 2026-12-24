import type { ItemType } from "@/lib/constants";

/**
 * Shared class names. Colours come only from the tokens in globals.css.
 * Below `lg` controls are 44px tall for thumbs, and fields use 16px text
 * because iPhones zoom the page in on anything smaller.
 */
export const container = "mx-auto max-w-5xl px-4 sm:px-6 xl:max-w-6xl 2xl:max-w-7xl";

const button =
  "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-card border px-4 text-sm font-medium transition-colors duration-150 lg:min-h-10";
export const primaryButton = `${button} border-primary bg-primary [background-image:var(--primary-sheen)] text-primary-foreground hover:bg-primary/90 hover:[background-image:none]`;
export const secondaryButton = `${button} border-border bg-card text-card-foreground hover:bg-muted`;

export const iconButton =
  "grid size-11 cursor-pointer place-items-center rounded-card text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground lg:size-9";

export const panel = "rounded-card border border-border bg-card text-card-foreground shadow-surface";
export const card = `${panel} transition-[box-shadow,border-color] duration-150 hover:border-primary/30 hover:shadow-float`;
export const chip =
  "inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground transition-colors duration-150";
export const field =
  "min-h-11 w-full rounded-card border border-input bg-card px-3 text-base text-card-foreground placeholder:text-muted-foreground lg:min-h-10 lg:text-sm";
export const textLink = "text-link underline-offset-4 hover:underline";
export const pageTitle = "text-3xl font-bold tracking-tight break-words sm:text-4xl";
export const sectionTitle = "text-xl font-semibold tracking-tight";

export const TYPE_BADGE: Record<ItemType, string> = {
  model: "bg-tone-model/10 text-tone-model",
  paper: "bg-tone-paper/10 text-tone-paper",
  repo: "bg-tone-repo/10 text-tone-repo",
};
