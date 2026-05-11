import "server-only";
import { EventEmitter } from "node:events";
import type { AnalysisEvent } from "@/lib/streaming/events";

export type BusEvent = { event: AnalysisEvent["event"]; data: AnalysisEvent["data"] };

const CLEANUP_DELAY_MS = 60_000;

type Entry = {
  emitter: EventEmitter;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
};

const buses = new Map<string, Entry>();

export function getOrCreateBus(id: string): EventEmitter {
  let entry = buses.get(id);
  if (entry) {
    if (entry.cleanupTimer) {
      clearTimeout(entry.cleanupTimer);
      entry.cleanupTimer = null;
    }
    return entry.emitter;
  }
  const emitter = new EventEmitter();
  emitter.setMaxListeners(0);
  entry = { emitter, cleanupTimer: null };
  buses.set(id, entry);
  return emitter;
}

export function getBus(id: string): EventEmitter | null {
  return buses.get(id)?.emitter ?? null;
}

export function scheduleBusCleanup(id: string, delayMs = CLEANUP_DELAY_MS) {
  const entry = buses.get(id);
  if (!entry) return;
  if (entry.cleanupTimer) clearTimeout(entry.cleanupTimer);
  entry.cleanupTimer = setTimeout(() => {
    entry.emitter.removeAllListeners();
    buses.delete(id);
  }, delayMs);
}
