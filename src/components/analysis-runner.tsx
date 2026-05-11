"use client";

import { useRouter } from "next/navigation";
import { useEffect, useReducer, useState } from "react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { analysisEventSchema } from "@/lib/streaming/event-schema";
import type { AnalysisEvent, PhaseName } from "@/lib/streaming/events";
import type {
  AggregatesPayload,
  AnalysisResult,
  CellResult,
  MentionsExtraction,
  Recommendations,
} from "@/types/analysis";
import type { LlmProvider } from "@/types/llm";
import type { GeneratedPrompt } from "@/types/prompts";

type State = {
  status: "running" | "finished" | "error";
  id: string;
  meta: { url: string; brand: string; prompts: GeneratedPrompt[]; startedAt: string };
  cells: Record<string, CellResult>;
  mentions: MentionsExtraction | null;
  aggregates: AggregatesPayload | null;
  recommendations: Recommendations | null;
  error: string | null;
  startedAtMs: number;
  currentPhase: PhaseName | null;
  finishedPhases: Set<PhaseName>;
  lastHeartbeatAt: number | null;
};

function cellKey(promptId: string, provider: LlmProvider) {
  return `${promptId}:${provider}`;
}

function buildInitialState(id: string, result: AnalysisResult, finishedAt: number | null): State {
  const cells: Record<string, CellResult> = {};
  const sourceCells = result.cells as Record<string, CellResult>;
  for (const p of result.meta.prompts) {
    cells[cellKey(p.id, "openai")] = sourceCells[cellKey(p.id, "openai")] ?? { status: "pending" };
    cells[cellKey(p.id, "gemini")] = sourceCells[cellKey(p.id, "gemini")] ?? { status: "pending" };
  }
  const finishedPhases: Set<PhaseName> = new Set();
  if (finishedAt !== null) {
    finishedPhases.add("cells_running");
    if (result.mentions) finishedPhases.add("extracting_mentions");
    if (result.aggregates) finishedPhases.add("computing_aggregates");
    if (result.recommendations) finishedPhases.add("generating_recommendations");
    finishedPhases.add("persisting");
  }
  return {
    status: finishedAt === null ? "running" : result.analysisError ? "error" : "finished",
    id,
    meta: result.meta,
    cells,
    mentions: result.mentions ?? null,
    aggregates: result.aggregates ?? null,
    recommendations: result.recommendations ?? null,
    error: result.analysisError ?? null,
    startedAtMs: new Date(result.meta.startedAt).getTime(),
    currentPhase: null,
    finishedPhases,
    lastHeartbeatAt: null,
  };
}

type Action = { type: "event"; event: AnalysisEvent } | { type: "streamError"; message: string };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "streamError":
      return { ...state, status: "error", error: action.message };
    case "event": {
      const { event, data } = action.event;
      switch (event) {
        case "meta": {
          const cells: Record<string, CellResult> = { ...state.cells };
          for (const p of data.prompts) {
            if (!cells[cellKey(p.id, "openai")])
              cells[cellKey(p.id, "openai")] = { status: "pending" };
            if (!cells[cellKey(p.id, "gemini")])
              cells[cellKey(p.id, "gemini")] = { status: "pending" };
          }
          return {
            ...state,
            meta: {
              url: data.url,
              brand: data.brand,
              prompts: data.prompts,
              startedAt: data.startedAt,
            },
            cells,
          };
        }
        case "phase.start":
          return { ...state, currentPhase: data.name };
        case "phase.end": {
          const next = new Set(state.finishedPhases);
          next.add(data.name);
          return { ...state, currentPhase: null, finishedPhases: next };
        }
        case "heartbeat":
          return { ...state, lastHeartbeatAt: data.at };
        case "cell.start": {
          const key = cellKey(data.promptId, data.provider);
          const existing = state.cells[key];
          // Idempotent: don't downgrade a 'done' or 'error' back to 'running' on replay.
          if (existing && (existing.status === "done" || existing.status === "error")) return state;
          return {
            ...state,
            cells: {
              ...state.cells,
              [key]: { status: "running", startedAt: Date.now() },
            },
          };
        }
        case "cell.done":
          return {
            ...state,
            cells: {
              ...state.cells,
              [cellKey(data.promptId, data.provider)]: {
                status: "done",
                answerText: data.answerText,
                citations: data.citations,
                latencyMs: data.latencyMs,
              },
            },
          };
        case "cell.error":
          return {
            ...state,
            cells: {
              ...state.cells,
              [cellKey(data.promptId, data.provider)]: { status: "error", error: data.error },
            },
          };
        case "mentions":
          return { ...state, mentions: data };
        case "aggregates":
          return { ...state, aggregates: data };
        case "recommendations":
          return { ...state, recommendations: data };
        case "analysis.error":
          return { ...state, error: data.message };
        case "done":
          return { ...state, status: state.error ? "error" : "finished" };
      }
      return state;
    }
  }
}

const STREAM_EVENTS: AnalysisEvent["event"][] = [
  "meta",
  "phase.start",
  "phase.end",
  "heartbeat",
  "cell.start",
  "cell.done",
  "cell.error",
  "mentions",
  "aggregates",
  "recommendations",
  "analysis.error",
  "done",
];

export function AnalysisRunner({
  id,
  initialResult,
  finishedAt,
}: {
  id: string;
  initialResult: AnalysisResult;
  finishedAt: number | null;
}) {
  const router = useRouter();
  const [state, dispatch] = useReducer(reducer, buildInitialState(id, initialResult, finishedAt));
  const [cancelling, setCancelling] = useState(false);

  // Polling safety net: if SSE silently drops the `done` transition (HMR,
  // network blip, server restart), poll the analysis row every 5s while we
  // think we're still running. Once the server says finished, refresh the
  // route so SSR re-renders with the final state.
  useEffect(() => {
    if (state.status !== "running") return;
    let cancelled = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/analyses/${id}`, { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { row: { finished_at: number | null } };
        if (cancelled) return;
        if (json.row.finished_at !== null) {
          router.refresh();
        }
      } catch {
        // network errors are fine — we'll try again on the next tick
      }
    };
    const interval = setInterval(tick, 5000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [id, state.status, router]);

  useEffect(() => {
    if (state.status !== "running") return;

    const es = new EventSource(`/api/analyses/${id}/stream`);
    const handlers: Array<{ event: string; fn: (evt: MessageEvent) => void }> = [];

    for (const name of STREAM_EVENTS) {
      const fn = (evt: MessageEvent) => {
        let payload: unknown;
        try {
          payload = JSON.parse(evt.data);
        } catch {
          return;
        }
        const parsed = analysisEventSchema.safeParse({ event: name, data: payload });
        if (!parsed.success) {
          return;
        }
        dispatch({ type: "event", event: parsed.data as AnalysisEvent });
      };
      es.addEventListener(name, fn);
      handlers.push({ event: name, fn });
    }

    es.onerror = () => {
      // EventSource auto-reconnects. If the stream actually ended (server closed cleanly),
      // we'll already have received `done`. Otherwise, log silently — no toast spam.
    };

    return () => {
      for (const h of handlers) es.removeEventListener(h.event, h.fn);
      es.close();
    };
  }, [id, state.status]);

  useEffect(() => {
    if (state.status !== "running") setCancelling(false);
  }, [state.status]);

  async function handleCancel() {
    if (cancelling) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/analyses/${id}/cancel`, { method: "POST" });
      if (!res.ok) {
        const txt = await res.text();
        toast.error(`Cancel failed: ${txt}`);
        setCancelling(false);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Cancel failed");
      setCancelling(false);
    }
  }

  return (
    <DashboardShell
      id={id}
      meta={state.meta}
      cells={state.cells}
      mentions={state.mentions}
      aggregates={state.aggregates}
      recommendations={state.recommendations}
      status={state.status}
      error={state.error}
      startedAtMs={state.startedAtMs}
      finishedAtMs={finishedAt}
      currentPhase={state.currentPhase}
      finishedPhases={state.finishedPhases}
      lastHeartbeatAt={state.lastHeartbeatAt}
      onCancel={state.status === "running" ? handleCancel : undefined}
      cancelling={cancelling}
    />
  );
}
