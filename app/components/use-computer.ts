"use client";

import { useSyncExternalStore } from "react";
import { findComputer } from "@/lib/hardware";

// The visitor's computer lives in this browser only, as an id from lib/hardware.ts.
const KEY = "computer";
const listeners = new Set<() => void>();
let current = "";

function read(): string {
  try {
    current = localStorage.getItem(KEY) ?? "";
  } catch {
    // Storage can be blocked; the choice then lasts until the page is closed.
  }
  return current;
}

export function setComputer(id: string) {
  current = id;
  try {
    localStorage.setItem(KEY, id);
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

export const useComputer = () => findComputer(useSyncExternalStore(subscribe, read, () => ""));
