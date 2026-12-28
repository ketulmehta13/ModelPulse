"use client";

import { useSyncExternalStore } from "react";
import { parseIds } from "@/lib/saved";

// Saved items live in this browser only: a list of ids, newest first.
const KEY = "saved";
const NONE: string[] = [];
const listeners = new Set<() => void>();
let text = "";
let ids = NONE;

export function readSaved(): string[] {
  let stored = text;
  try {
    stored = localStorage.getItem(KEY) ?? "";
  } catch {
    // Storage can be blocked; the list then lasts until the page is closed.
  }
  // The same array comes back until the list changes, as React requires.
  if (stored !== text) {
    text = stored;
    ids = parseIds(stored);
  }
  return ids;
}

function write(next: string[]) {
  text = next.join(",");
  ids = next;
  try {
    localStorage.setItem(KEY, text);
  } catch {}
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Fires when another tab changes the list.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export const useSaved = () => useSyncExternalStore(subscribe, readSaved, () => NONE);
export const addSaved = (added: string[]) => write([...new Set([...added, ...readSaved()])]);
export const removeSaved = (removed: string[]) => write(readSaved().filter((id) => !removed.includes(id)));
