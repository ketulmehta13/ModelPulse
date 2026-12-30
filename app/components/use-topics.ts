"use client";

import { useSyncExternalStore } from "react";
import type { AiTag } from "@/lib/constants";
import { joinTopics, parseTopics } from "@/lib/address";

// Followed topics live in this browser only, as "agents,vision".
const KEY = "topics";
const listeners = new Set<() => void>();
let current = "";

function read(): string {
  try {
    current = joinTopics(parseTopics(localStorage.getItem(KEY) ?? ""));
  } catch {
    // Storage can be blocked; the choice then lasts until the page is closed.
  }
  return current;
}

export function toggleTopic(topic: AiTag) {
  const topics = parseTopics(read());
  current = joinTopics(topics.includes(topic) ? topics.filter((other) => other !== topic) : [...topics, topic]);
  try {
    localStorage.setItem(KEY, current);
  } catch {}
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Fires when another tab changes the choice.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** The followed topics as one text, always in the same order, or "" for none. */
export const useTopics = () => useSyncExternalStore(subscribe, read, () => "");
