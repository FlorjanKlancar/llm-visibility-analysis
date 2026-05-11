import "server-only";
import type {
  AggregatesPayload,
  AnalysisResult,
  CellResult,
  MentionsExtraction,
  Recommendations,
} from "@/types/analysis";
import type { Citation, LlmProvider } from "@/types/llm";
import type { GeneratedPrompt } from "@/types/prompts";
import { LIMITS } from "../config";
import { finalizeAnalysis, updateAnalysisPayload } from "../db";
import { cellKey } from "../format";
import type { JobEventSink } from "../jobs/job-sink";
import { askGemini, askOpenAI } from "../llm/clients";
import logger from "../logger";
import { extractMentions } from "../prompts/extract-mentions";
import { type CellInputForRecs, generateRecommendations } from "../prompts/recommendations";
import type { PhaseName } from "../streaming/events";
import { groupByDomain } from "./citations";
import { computeAggregates, mergeCanonicalForms } from "./scoring";

const HEARTBEAT_INTERVAL_MS = 2000;

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
}

function sanitizeLlmError(err: unknown, _scope: string): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (err instanceof Error && err.name === "LlmTimeoutError") return "Provider timed out";
  if (/429|rate.?limit|quota/i.test(raw)) return "Provider rate-limited";
  if (/abort|cancel/i.test(raw)) return "Cancelled";
  if (/network|fetch failed|ENOTFOUND|ECONN/i.test(raw)) return "Network error reaching provider";
  return "Provider error";
}

type CellRecord = {
  promptId: string;
  provider: LlmProvider;
  stage: string;
  promptText: string;
  answerText?: string;
  citations?: Citation[];
  error?: string;
};

export async function runAnalysis(args: {
  id: string;
  url: string;
  brand: string;
  siteSummary: string;
  startedAt: string;
  prompts: GeneratedPrompt[];
  sink: JobEventSink;
  signal?: AbortSignal;
}) {
  const { id, url, brand, siteSummary, prompts, sink, signal, startedAt } = args;
  const startTs = new Date(startedAt).getTime();
  const log = logger.child({ analysisId: id, brand });

  const result: AnalysisResult = {
    meta: { url, brand, prompts, startedAt },
    cells: {},
    aggregates: undefined,
    mentions: undefined,
    recommendations: undefined,
  };
  for (const p of prompts) {
    result.cells[cellKey(p.id, "openai")] = { status: "pending" };
    result.cells[cellKey(p.id, "gemini")] = { status: "pending" };
  }

  log.info({ url, promptCount: prompts.length }, "Analysis started");
  sink.emit("meta", { id, url, brand, prompts, startedAt });

  const heartbeat = setInterval(() => {
    sink.emit("heartbeat", { at: Date.now() });
  }, HEARTBEAT_INTERVAL_MS);

  async function runPhase<T>(name: PhaseName, fn: () => Promise<T> | T): Promise<T> {
    const at = Date.now();
    sink.emit("phase.start", { name, at });
    try {
      return await fn();
    } finally {
      const end = Date.now();
      sink.emit("phase.end", { name, at: end, durationMs: end - at });
    }
  }

  try {
    const cells: CellRecord[] = [];
    const providers: LlmProvider[] = ["openai", "gemini"];

    await runPhase("cells_running", async () => {
      const tasks = prompts.flatMap((p) =>
        providers.map(async (provider) => {
          const cell: CellRecord = {
            promptId: p.id,
            provider,
            stage: p.stage,
            promptText: p.text,
          };
          cells.push(cell);
          sink.emit("cell.start", { promptId: p.id, provider });
          result.cells[cellKey(p.id, provider)] = { status: "running", startedAt: Date.now() };
          try {
            const fn = provider === "openai" ? askOpenAI : askGemini;
            const ans = await fn(p.text, signal);
            cell.answerText = ans.text;
            cell.citations = ans.citations;
            const done: CellResult = {
              status: "done",
              answerText: ans.text,
              citations: ans.citations,
              latencyMs: ans.latencyMs,
            };
            result.cells[cellKey(p.id, provider)] = done;
            sink.emit("cell.done", {
              promptId: p.id,
              provider,
              answerText: ans.text,
              citations: ans.citations,
              latencyMs: ans.latencyMs,
            });
            updateAnalysisPayload(id, result);
          } catch (err) {
            const message = sanitizeLlmError(err, `cell:${provider}`);
            log.warn({ err, promptId: p.id, provider }, "Cell failed");
            cell.error = message;
            result.cells[cellKey(p.id, provider)] = { status: "error", error: message };
            sink.emit("cell.error", { promptId: p.id, provider, error: message });
            updateAnalysisPayload(id, result);
          }
        }),
      );
      await Promise.allSettled(tasks);
    });

    const completedCells = cells.filter((c) => c.answerText !== undefined && !c.error);

    throwIfAborted(signal);

    if (completedCells.length === 0) {
      result.analysisError = signal?.aborted
        ? "Cancelled"
        : "All LLM calls failed. Check API keys, quota, and network.";
      sink.emit("analysis.error", { message: result.analysisError });
      await runPhase("persisting", () => {
        finalizeAnalysis({
          id,
          finishedAt: Date.now(),
          overallVisibility: null,
          payload: result,
        });
      });
      sink.emit("done", {
        finishedAt: new Date().toISOString(),
        durationMs: Date.now() - startTs,
      });
      return;
    }

    let mentions: MentionsExtraction | undefined;
    try {
      mentions = await runPhase("extracting_mentions", async () => {
        const raw = await extractMentions(
          brand,
          completedCells.map((c) => ({
            promptId: c.promptId,
            provider: c.provider,
            answerText: c.answerText ?? "",
          })),
        );
        return mergeCanonicalForms(raw);
      });
    } catch (err) {
      const message = sanitizeLlmError(err, "extract_mentions");
      log.error({ err }, "Mention extraction failed");
      result.analysisError = message;
      sink.emit("analysis.error", { message });
      await runPhase("persisting", () => {
        finalizeAnalysis({
          id,
          finishedAt: Date.now(),
          overallVisibility: null,
          payload: result,
        });
      });
      sink.emit("done", {
        finishedAt: new Date().toISOString(),
        durationMs: Date.now() - startTs,
      });
      return;
    }
    throwIfAborted(signal);
    result.mentions = mentions;
    sink.emit("mentions", mentions);
    updateAnalysisPayload(id, result);

    const aggregates = await runPhase("computing_aggregates", () => {
      const citationDomains: AggregatesPayload["citationDomains"] = {
        openai: groupByDomain(
          completedCells.filter((c) => c.provider === "openai").flatMap((c) => c.citations ?? []),
        ),
        gemini: groupByDomain(
          completedCells.filter((c) => c.provider === "gemini").flatMap((c) => c.citations ?? []),
        ),
      };
      return computeAggregates(mentions as MentionsExtraction, citationDomains, brand);
    });
    throwIfAborted(signal);
    result.aggregates = aggregates;
    sink.emit("aggregates", aggregates);
    updateAnalysisPayload(id, result);

    let recs: Recommendations | undefined;
    try {
      recs = await runPhase("generating_recommendations", async () => {
        const recsInput: CellInputForRecs[] = completedCells.map((c) => ({
          promptId: c.promptId,
          stage: c.stage,
          text: c.promptText,
          provider: c.provider,
          answerExcerpt: (c.answerText ?? "").slice(0, LIMITS.answerExcerptChars),
          citations: c.citations ?? [],
        }));
        return generateRecommendations({
          brand,
          siteSummary,
          prompts,
          aggregates,
          cells: recsInput,
        });
      });
      result.recommendations = recs;
      sink.emit("recommendations", recs);
      updateAnalysisPayload(id, result);
    } catch (err) {
      const message = sanitizeLlmError(err, "recommendations");
      log.warn({ err }, "Recommendations failed");
      result.analysisError = message;
      sink.emit("analysis.error", { message });
    }

    await runPhase("persisting", () => {
      finalizeAnalysis({
        id,
        finishedAt: Date.now(),
        overallVisibility: aggregates.visibility.overall,
        payload: result,
      });
    });

    log.info({ durationMs: Date.now() - startTs }, "Analysis complete");
    sink.emit("done", {
      finishedAt: new Date().toISOString(),
      durationMs: Date.now() - startTs,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      log.info("Analysis cancelled");
      result.analysisError = "Cancelled";
      finalizeAnalysis({ id, finishedAt: Date.now(), overallVisibility: null, payload: result });
      sink.emit("analysis.error", { message: "Cancelled" });
      sink.emit("done", { finishedAt: new Date().toISOString(), durationMs: Date.now() - startTs });
      return;
    }
    log.error({ err }, "Unexpected error in runAnalysis");
    throw err;
  } finally {
    clearInterval(heartbeat);
  }
}
