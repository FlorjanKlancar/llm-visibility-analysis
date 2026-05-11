"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { derivedLoadingStep } from "@/lib/dashboard/adapters";
import type { PhaseName } from "@/lib/streaming/events";
import type {
  AggregatesPayload,
  CellResult,
  MentionsExtraction,
  Recommendations as RecsType,
} from "@/types/analysis";
import type { GeneratedPrompt } from "@/types/prompts";
import { BrandMentionsTable } from "./brand-mentions-table";
import { CitationsCard } from "./citations-card";
import { CitationsSkeleton } from "./citations-skeleton";
import { CitationsTable } from "./citations-table";
import { DashboardHeader } from "./dashboard-header";
import { HeroStats } from "./hero-stats";
import { LLMPanel } from "./llm-panel";
import { LoadingProgressHero } from "./loading-progress-hero";
import { PromptCard } from "./prompt-card";
import { PromptStream } from "./prompt-stream";
import { Recommendations } from "./recommendations";
import { TabBar, type TabId } from "./tab-bar";

type DashStatus = "idle" | "running" | "finished" | "error";

type Props = {
  id: string;
  meta: { url: string; brand: string; prompts: GeneratedPrompt[]; startedAt: string };
  cells: Record<string, CellResult>;
  mentions: MentionsExtraction | null;
  aggregates: AggregatesPayload | null;
  recommendations: RecsType | null;
  status: DashStatus;
  error: string | null;
  startedAtMs: number;
  finishedAtMs: number | null;
  currentPhase: PhaseName | null;
  finishedPhases: Set<PhaseName>;
  lastHeartbeatAt: number | null;
  onCancel?: () => void;
  cancelling?: boolean;
};

function deriveDomain(url: string): string {
  try {
    const u = new URL(url.startsWith("http") ? url : `https://${url}`);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function useTickingElapsed(startedAtMs: number, active: boolean): number {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setElapsed(Math.max(0, Date.now() - startedAtMs)), 100);
    return () => clearInterval(t);
  }, [active, startedAtMs]);
  return elapsed;
}

export function DashboardShell({
  id: _id,
  meta,
  cells,
  mentions,
  aggregates,
  recommendations,
  status,
  error,
  startedAtMs,
  finishedAtMs,
  currentPhase,
  finishedPhases,
  onCancel,
  cancelling,
}: Props) {
  const [tab, setTab] = useState<TabId>("overview");

  const promptIds = useMemo(() => meta.prompts.map((p) => p.id), [meta.prompts]);
  const cellsArray = Object.values(cells);
  const cellsTotal = meta.prompts.length * 2;
  const cellsDone = cellsArray.filter((c) => c.status === "done").length;
  const openaiDone = meta.prompts.filter((p) => cells[`${p.id}:openai`]?.status === "done").length;
  const geminiDone = meta.prompts.filter((p) => cells[`${p.id}:gemini`]?.status === "done").length;

  const loadingState = useMemo(
    () =>
      derivedLoadingStep({
        cells,
        promptIds,
        aggregatesReady: aggregates !== null,
        mentionsReady: mentions !== null,
        currentPhase,
        finishedPhases,
        running: status === "running" || status === "idle",
      }),
    [cells, promptIds, aggregates, mentions, currentPhase, finishedPhases, status],
  );

  const elapsedMs = useTickingElapsed(startedAtMs, status === "running");
  const dashStatus = status === "idle" ? "running" : status;

  const uniqueCitationDomains = useMemo(() => {
    if (!aggregates) return 0;
    const set = new Set<string>();
    for (const c of aggregates.citationDomains.openai) set.add(c.domain);
    for (const c of aggregates.citationDomains.gemini) set.add(c.domain);
    return set.size;
  }, [aggregates]);

  return (
    <div className="flex flex-col">
      <DashboardHeader
        url={meta.url}
        status={dashStatus as "running" | "finished" | "error"}
        startedAtMs={startedAtMs}
        finishedAtMs={finishedAtMs}
        elapsedMs={elapsedMs}
      />

      {error && aggregates && (
        <div className="mx-auto mt-4 w-full max-w-6xl rounded-[12px] border border-warning bg-secondary px-4 py-3 text-[13px] text-foreground">
          <strong>Analysis error:</strong> {error}
        </div>
      )}

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-7 pb-10 pt-5">
        {status === "running" || status === "idle" ? (
          <>
            <LoadingProgressHero state={loadingState} domain={deriveDomain(meta.url)} />

            <PromptStream prompts={meta.prompts} active={loadingState.step <= 1} />

            <div className="grid grid-cols-1 gap-5 lg:[grid-template-columns:1.2fr_1fr]">
              <LLMPanel
                llm="ChatGPT"
                state={loadingState.openai}
                marketShare={aggregates?.marketShare.openai}
                brand={meta.brand}
                cellsDone={openaiDone}
                cellsTotal={meta.prompts.length}
              />
              <LLMPanel
                llm="Gemini"
                state={loadingState.gemini}
                marketShare={aggregates?.marketShare.gemini}
                brand={meta.brand}
                cellsDone={geminiDone}
                cellsTotal={meta.prompts.length}
              />
            </div>

            <CitationsSkeleton
              state={aggregates ? "done" : loadingState.gemini === "done" ? "loading" : "pending"}
              citationDomains={aggregates?.citationDomains ?? null}
            />

            {onCancel && (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onCancel}
                  disabled={cancelling}
                >
                  {cancelling ? "Cancelling…" : "Cancel analysis"}
                </Button>
              </div>
            )}

            <div className="font-mono text-[11.5px] text-subtle text-center">
              {cellsDone} / {cellsTotal} cells complete
            </div>
          </>
        ) : status === "error" && !aggregates ? (
          <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-4 px-7 py-20 text-center">
            <p className="text-[15px] font-medium text-foreground">
              {error === "Cancelled" ? "Analysis was cancelled" : "Analysis failed"}
            </p>
            <p className="text-[13px] text-muted-foreground">
              {error === "Cancelled"
                ? "No results were saved. Start a new analysis to see how your brand performs."
                : (error ?? "An unexpected error occurred.")}
            </p>
            <Link
              href="/"
              className="mt-2 rounded-lg border border-border bg-secondary px-4 py-2 text-[13px] font-medium text-foreground transition-colors hover:bg-secondary/80"
            >
              Start new analysis
            </Link>
          </div>
        ) : (
          <>
            {aggregates && (
              <HeroStats
                aggregates={aggregates}
                brand={meta.brand}
                promptCount={meta.prompts.length}
              />
            )}

            <TabBar
              tab={tab}
              onChange={setTab}
              counts={{
                prompts: meta.prompts.length,
                citations: uniqueCitationDomains,
              }}
            />

            {tab === "overview" && aggregates && (
              <div
                className="grid items-stretch gap-5"
                style={{ gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)" }}
              >
                <BrandMentionsTable aggregates={aggregates} brand={meta.brand} />
                <CitationsCard citationDomains={aggregates.citationDomains} />
              </div>
            )}

            {tab === "prompts" && (
              <div className="flex flex-col gap-2.5">
                {meta.prompts.map((p) => (
                  <PromptCard
                    key={p.id}
                    prompt={p}
                    cells={cells}
                    mentions={mentions}
                    brand={meta.brand}
                  />
                ))}
              </div>
            )}

            {tab === "citations" && aggregates && (
              <CitationsTable citationDomains={aggregates.citationDomains} />
            )}

            <Recommendations recs={recommendations} />
          </>
        )}
      </div>
    </div>
  );
}
