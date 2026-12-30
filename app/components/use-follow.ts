"use client";

import { useEffect, useSyncExternalStore } from "react";
import { afterCheck, afterLook, EMPTY, isDue, parseFollow, type Follow } from "@/lib/follow";
import type { CardData } from "@/lib/queries";
import { SAVED_BATCH } from "@/lib/saved";
import { loadSavedItems } from "./actions";

const KEY = "follow";
const listeners = new Set<() => void>();
let text = "";
let follow = EMPTY;
let asking = false;

export function readFollow(): Follow {
  let stored = text;
  try {
    stored = localStorage.getItem(KEY) ?? "";
  } catch {
    // Storage can be blocked; then nothing is remembered.
  }
  if (stored !== text) {
    text = stored;
    follow = parseFollow(stored);
  }
  return follow;
}

function write(next: Follow) {
  text = JSON.stringify(next);
  follow = next;
  try {
    localStorage.setItem(KEY, text);
  } catch {}
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** How many saved items jumped since the visitor last opened the list. Asks the server about once an hour, and only when something is saved. */
export function useJumps(saved: string[]): number {
  const { jumped } = useSyncExternalStore(subscribe, readFollow, () => EMPTY);
  useEffect(() => {
    const watched = saved.slice(0, SAVED_BATCH);
    if (asking || !isDue(readFollow(), watched, Date.now())) return;
    asking = true;
    // An extra: without an answer the bookmark simply shows no dot.
    loadSavedItems(watched)
      .then((items) => write(afterCheck(readFollow(), items, Date.now())), () => {})
      .finally(() => { asking = false; });
  }, [saved]);
  return jumped.filter((id) => saved.includes(id)).length;
}

export const markLooked = (items: Pick<CardData, "id" | "metric">[]) => write(afterLook(items, Date.now()));
