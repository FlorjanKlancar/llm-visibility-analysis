import "server-only";
import { nanoid } from "nanoid";
import { runAnalysis } from "@/lib/analysis/orchestrate";
import { finalizeAnalysis, markStaleJobsAsInterrupted, saveAnalysisStub } from "@/lib/db";
import logger from "@/lib/logger";
import type { AnalysisEvent } from "@/lib/streaming/events";
import type { AnalysisResult } from "@/types/analysis";
import type { GeneratedPrompt } from "@/types/prompts";
import { getOrCreateBus, scheduleBusCleanup } from "./event-bus";
import type { JobEventSink } from "./job-sink";

const log = logger.child({ module: "runner" });

const MAX_CONCURRENCY = 3;

let initialized = false;
function ensureInit() {
  if (initialized) return;
  initialized = true;
  try {
    const swept = markStaleJobsAsInterrupted();
    if (swept > 0) {
      log.info({ swept }, "Marked stale jobs as interrupted");
    }
  } catch (err) {
    log.error({ err }, "Failed to mark stale jobs as interrupted");
  }
}

type JobInput = {
  id: string;
  url: string;
  brand: string;
  siteSummary: string;
  prompts: GeneratedPrompt[];
  startedAt: string;
};

const queue: JobInput[] = [];
const running = new Set<string>();
const controllers = new Map<string, AbortController>();

export function enqueueJob(input: {
  url: string;
  brand: string;
  siteSummary: string;
  prompts: GeneratedPrompt[];
}): { id: string } {
  ensureInit();
  const id = nanoid(12);
  const startedAt = new Date().toISOString();
  const startTs = Date.now();

  const initialResult: AnalysisResult = {
    meta: { url: input.url, brand: input.brand, prompts: input.prompts, startedAt },
    cells: {},
  };
  for (const p of input.prompts) {
    initialResult.cells[`${p.id}:openai`] = { status: "pending" };
    initialResult.cells[`${p.id}:gemini`] = { status: "pending" };
  }

  saveAnalysisStub({
    id,
    url: input.url,
    brand: input.brand,
    startedAt: startTs,
    payload: initialResult,
  });

  queue.push({ id, ...input, startedAt });
  pump();
  return { id };
}

export function cancelJob(id: string): boolean {
  const ctrl = controllers.get(id);
  if (!ctrl) {
    const idx = queue.findIndex((j) => j.id === id);
    if (idx === -1) return false;
    const [job] = queue.splice(idx, 1);
    cancelQueuedJob(job);
    return true;
  }
  ctrl.abort();
  return true;
}

function cancelQueuedJob(job: JobInput) {
  const startTs = new Date(job.startedAt).getTime();
  const result: AnalysisResult = {
    meta: { url: job.url, brand: job.brand, prompts: job.prompts, startedAt: job.startedAt },
    cells: {},
    analysisError: "Cancelled before starting",
  };
  for (const p of job.prompts) {
    result.cells[`${p.id}:openai`] = { status: "error", error: "Cancelled" };
    result.cells[`${p.id}:gemini`] = { status: "error", error: "Cancelled" };
  }
  finalizeAnalysis({
    id: job.id,
    finishedAt: startTs + 1,
    overallVisibility: null,
    payload: result,
  });
  const bus = getOrCreateBus(job.id);
  bus.emit("event", {
    event: "analysis.error",
    data: { message: "Cancelled before starting" },
  } satisfies BusFrame);
  bus.emit("event", {
    event: "done",
    data: { finishedAt: new Date().toISOString(), durationMs: 0 },
  } satisfies BusFrame);
  scheduleBusCleanup(job.id);
}

type BusFrame = { event: AnalysisEvent["event"]; data: AnalysisEvent["data"] };

function pump() {
  while (running.size < MAX_CONCURRENCY && queue.length > 0) {
    const job = queue.shift();
    if (job === undefined) break;
    running.add(job.id);
    void runOne(job);
  }
}

async function runOne(job: JobInput) {
  const ctrl = new AbortController();
  controllers.set(job.id, ctrl);
  const bus = getOrCreateBus(job.id);
  const sink: JobEventSink = {
    emit: (event, data) => {
      bus.emit("event", { event, data } satisfies BusFrame);
    },
  };
  try {
    await runAnalysis({
      id: job.id,
      url: job.url,
      brand: job.brand,
      siteSummary: job.siteSummary,
      prompts: job.prompts,
      startedAt: job.startedAt,
      sink,
      signal: ctrl.signal,
    });
  } catch (err) {
    log.error({ err, jobId: job.id }, "Unhandled error in runOne");
    const message = err instanceof Error ? err.message : "Unexpected error";
    sink.emit("analysis.error", { message });
    sink.emit("done", { finishedAt: new Date().toISOString(), durationMs: 0 });
  } finally {
    running.delete(job.id);
    controllers.delete(job.id);
    scheduleBusCleanup(job.id);
    pump();
  }
}

export function jobStatus(id: string): "queued" | "running" | "unknown" {
  if (running.has(id)) return "running";
  if (queue.some((j) => j.id === id)) return "queued";
  return "unknown";
}
