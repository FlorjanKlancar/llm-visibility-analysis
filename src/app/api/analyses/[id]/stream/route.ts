import type { NextRequest } from "next/server";
import { getAnalysis } from "@/lib/db";
import { getOrCreateBus } from "@/lib/jobs/event-bus";
import type { AnalysisEvent, PhaseName } from "@/lib/streaming/events";
import { createSseStream } from "@/lib/streaming/sse";
import type { AnalysisResult, CellResult } from "@/types/analysis";
import type { LlmProvider } from "@/types/llm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type BusFrame = { event: AnalysisEvent["event"]; data: AnalysisEvent["data"] };

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // Subscribe to the bus BEFORE any await/IO so we don't miss the `done` event
  // if the job completes between our DB read and our subscription. Buffer
  // forwarded frames until replay finishes to keep the wire order: replay → live.
  const bus = getOrCreateBus(id);
  const { stream, emitter: sse } = createSseStream();
  sse.comment("ready");

  let replayed = false;
  let sawDoneFromBus = false;
  const buffered: BusFrame[] = [];

  let closed = false;
  const closeStream = () => {
    if (closed) return;
    closed = true;
    bus.off("event", forward);
    sse.close();
  };

  const forward = (frame: BusFrame) => {
    if (!replayed) {
      buffered.push(frame);
      if (frame.event === "done") sawDoneFromBus = true;
      return;
    }
    sse.emit(frame.event, frame.data);
    if (frame.event === "done") closeStream();
  };

  bus.on("event", forward);

  const found = getAnalysis(id);
  if (!found) {
    bus.off("event", forward);
    sse.close();
    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { row, result } = found;
  replayFromDb(sse, id, row.url, row.brand, row.finished_at, result);

  // Flush any frames the bus delivered while we were replaying.
  replayed = true;
  for (const frame of buffered) {
    sse.emit(frame.event, frame.data);
  }
  buffered.length = 0;

  if (row.finished_at !== null || sawDoneFromBus) {
    closeStream();
  } else {
    req.signal.addEventListener("abort", () => {
      bus.off("event", forward);
    });
  }

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

function replayFromDb(
  sse: ReturnType<typeof createSseStream>["emitter"],
  id: string,
  url: string,
  brand: string,
  finishedAt: number | null,
  result: AnalysisResult,
) {
  const startedAt = result.meta.startedAt;
  sse.emit("meta", {
    id,
    url,
    brand,
    prompts: result.meta.prompts,
    startedAt,
  });

  let anyCellTerminal = false;
  for (const p of result.meta.prompts) {
    for (const provider of ["openai", "gemini"] as LlmProvider[]) {
      const cell = result.cells[`${p.id}:${provider}`] as CellResult | undefined;
      if (!cell || cell.status === "pending") continue;
      sse.emit("cell.start", { promptId: p.id, provider });
      if (cell.status === "done") {
        anyCellTerminal = true;
        sse.emit("cell.done", {
          promptId: p.id,
          provider,
          answerText: cell.answerText,
          citations: cell.citations,
          latencyMs: cell.latencyMs,
        });
      } else if (cell.status === "error") {
        anyCellTerminal = true;
        sse.emit("cell.error", { promptId: p.id, provider, error: cell.error });
      }
    }
  }

  // Synthesize phase events so a mid-flight reconnect (or refresh) can recover
  // currentPhase / finishedPhases from payload presence. Timestamps are best-effort.
  const phaseEnd = (name: PhaseName) => {
    sse.emit("phase.end", { name, at: Date.now(), durationMs: 0 });
  };
  const completedPhases: PhaseName[] = [];
  if (anyCellTerminal) completedPhases.push("cells_running");
  if (result.mentions) completedPhases.push("extracting_mentions");
  if (result.aggregates) completedPhases.push("computing_aggregates");
  if (result.recommendations) completedPhases.push("generating_recommendations");
  if (finishedAt !== null) completedPhases.push("persisting");
  for (const name of completedPhases) phaseEnd(name);

  if (result.mentions) sse.emit("mentions", result.mentions);
  if (result.aggregates) sse.emit("aggregates", result.aggregates);
  if (result.recommendations) sse.emit("recommendations", result.recommendations);
  if (result.analysisError) sse.emit("analysis.error", { message: result.analysisError });

  // If still running, mark the next undone phase as the current one so the UI
  // can render its label immediately on reconnect rather than flashing 'wrapping up'.
  if (finishedAt === null) {
    const PHASE_ORDER: PhaseName[] = [
      "cells_running",
      "extracting_mentions",
      "computing_aggregates",
      "generating_recommendations",
      "persisting",
    ];
    const completed = new Set(completedPhases);
    const nextPhase = PHASE_ORDER.find((p) => !completed.has(p));
    if (nextPhase) sse.emit("phase.start", { name: nextPhase, at: Date.now() });
  }

  if (finishedAt !== null) {
    const startedAtMs = new Date(startedAt).getTime();
    sse.emit("done", {
      finishedAt: new Date(finishedAt).toISOString(),
      durationMs: finishedAt - startedAtMs,
    });
  }
}
