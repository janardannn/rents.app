"use client";

import { useSyncExternalStore } from "react";

/**
 * The renter's shortlist: listing ids saved in this browser (localStorage), shared by every
 * heart button, the Shortlist section and the masthead count. Boards (shared links) are
 * created from it on the server; this store is just the local list.
 */
const KEY = "rents-shortlist";
const listeners = new Set<() => void>();
let cache: string[] | null = null;

function read(): string[] {
  if (cache) return cache;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(ids: string[]) {
  cache = ids;
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* private mode: keep in memory */
  }
  listeners.forEach(l => l());
}

export const shortlist = {
  get: read,
  has: (id: string) => read().includes(id),
  toggle(id: string) {
    const ids = read();
    write(ids.includes(id) ? ids.filter(x => x !== id) : [id, ...ids].slice(0, 30));
  },
  remove(id: string) {
    write(read().filter(x => x !== id));
  },
  set: write,
  subscribe(l: () => void) {
    listeners.add(l);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) {
        cache = null;
        l();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", onStorage);
    };
  },
};

const EMPTY: string[] = [];

/** Reactive list of saved listing ids. */
export function useShortlist(): string[] {
  return useSyncExternalStore(shortlist.subscribe, read, () => EMPTY);
}
