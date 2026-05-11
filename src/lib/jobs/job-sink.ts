import type { AnalysisEvent } from "@/lib/streaming/events";

export interface JobEventSink {
  emit<E extends AnalysisEvent>(event: E["event"], data: E["data"]): void;
}
