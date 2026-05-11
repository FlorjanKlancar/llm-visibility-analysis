"use client";

import { useSyncExternalStore } from "react";

function subscribe(callback: () => void): () => void {
  const t = setInterval(callback, 1000);
  return () => clearInterval(t);
}

export function useElapsed(startedAt: number | null, active: boolean): number {
  return useSyncExternalStore(
    active && startedAt !== null ? subscribe : () => () => {},
    () =>
      active && startedAt !== null ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : 0,
    () => 0,
  );
}
