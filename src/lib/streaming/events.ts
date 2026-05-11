import type { AggregatesPayload, MentionsExtraction, Recommendations } from "@/types/analysis";
import type { Citation, LlmProvider } from "@/types/llm";
import type { GeneratedPrompt } from "@/types/prompts";

export type PhaseName =
  | "cells_running"
  | "extracting_mentions"
  | "computing_aggregates"
  | "generating_recommendations"
  | "persisting";

export type AnalysisEvent =
  | {
      event: "meta";
      data: {
        id: string;
        url: string;
        brand: string;
        prompts: GeneratedPrompt[];
        startedAt: string;
      };
    }
  | { event: "phase.start"; data: { name: PhaseName; at: number } }
  | { event: "phase.end"; data: { name: PhaseName; at: number; durationMs: number } }
  | { event: "heartbeat"; data: { at: number } }
  | { event: "cell.start"; data: { promptId: string; provider: LlmProvider } }
  | {
      event: "cell.done";
      data: {
        promptId: string;
        provider: LlmProvider;
        answerText: string;
        citations: Citation[];
        latencyMs: number;
      };
    }
  | { event: "cell.error"; data: { promptId: string; provider: LlmProvider; error: string } }
  | { event: "mentions"; data: MentionsExtraction }
  | { event: "aggregates"; data: AggregatesPayload }
  | { event: "recommendations"; data: Recommendations }
  | { event: "analysis.error"; data: { message: string } }
  | { event: "done"; data: { finishedAt: string; durationMs: number } };

export type AnalysisEventName = AnalysisEvent["event"];
