"use client";

import { useState } from "react";
import { field, secondaryButton } from "../ui";
import { Icon } from "./icons";

/** Copies a link or other text. With `share`, it opens the device's own share menu instead where there is one. */
export function ShareLink({ link, label, copiedLabel = "Link copied", share }: { link: string; label: string; copiedLabel?: string; share?: { title: string } }) {
  const [result, setResult] = useState<{ link: string; copied: boolean }>();
  // Goes back to its first state when the link changes, because the old one is then out of date.
  const current = result?.link === link ? result : undefined;

  async function send() {
    if (share && "share" in navigator) {
      try {
        await navigator.share({ title: share.title, url: link });
        return;
      } catch (error) {
        // Closing the menu is a choice, not a failure. Anything else falls back to copying.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      setResult({ link, copied: true });
    } catch {
      setResult({ link, copied: false });
    }
  }

  return (
    <div className="min-w-0" aria-live="polite">
      <button type="button" onClick={send} className={`${secondaryButton} gap-2`}>
        {share && <Icon name="share" className="size-4.5" />}
        {current?.copied ? copiedLabel : label}
      </button>
      {current && !current.copied && (
        <label className="mt-3 block max-w-2xl text-sm">
          Your browser blocked copying. Copy it from here:
          <input readOnly value={link} onFocus={(event) => event.target.select()} className={`${field} mt-1`} />
        </label>
      )}
    </div>
  );
}
