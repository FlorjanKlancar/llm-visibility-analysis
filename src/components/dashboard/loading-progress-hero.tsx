import { Check, Zap } from "lucide-react";
import type { LoadingStepState } from "@/lib/dashboard/adapters";
import type { PhaseName } from "@/lib/streaming/events";
import { cn } from "@/lib/utils";

type Props = {
  state: LoadingStepState;
  domain: string;
};

type StepKey = "read" | "prompts" | "query" | "finalize";

type StepDef = {
  key: StepKey;
  label: string;
  sub: (ctx: { domain: string; currentPhase: PhaseName | null }) => string;
};

const PHASE_LABELS: Record<PhaseName, string> = {
  cells_running: "querying LLMs",
  extracting_mentions: "extracting brand mentions",
  computing_aggregates: "computing aggregates",
  generating_recommendations: "generating recommendations",
  persisting: "saving results",
};

const STEPS: StepDef[] = [
  { key: "read", label: "Reading site", sub: ({ domain }) => domain },
  { key: "prompts", label: "Generating prompts", sub: () => "across the buyer journey" },
  { key: "query", label: "Querying LLMs", sub: () => "ChatGPT and Gemini in parallel" },
  {
    key: "finalize",
    label: "Finalizing",
    sub: ({ currentPhase }) =>
      currentPhase && currentPhase !== "cells_running" ? PHASE_LABELS[currentPhase] : "wrapping up",
  },
];

type DotState = "pending" | "active" | "done";

const FINALIZING_PHASE_COUNT = 4;

function computePercent(state: LoadingStepState): number {
  const { step, finalizingPhasesDone } = state;
  if (step >= 4) return 100;
  if (step <= 0) return 0;
  if (step === 1) return 25;
  if (step === 2) return 50;
  // step === 3: 70% base, + up to 25% spread across the 4 finalizing phases (max 95%).
  const finalizing = Math.min(finalizingPhasesDone, FINALIZING_PHASE_COUNT);
  return 70 + Math.round((finalizing / FINALIZING_PHASE_COUNT) * 25);
}

export function LoadingProgressHero({ state, domain }: Props) {
  const { step, openai, gemini, currentPhase } = state;
  const percent = computePercent(state);

  const queryCardState: DotState =
    step >= 3
      ? "done"
      : openai === "done" && gemini === "done"
        ? "done"
        : step >= 2 || openai !== "pending" || gemini !== "pending"
          ? "active"
          : "pending";

  const finalizeCardState: DotState = step >= 4 ? "done" : step === 3 ? "active" : "pending";

  const cardStateAt = (i: number): DotState => {
    if (i < 2) return step > i ? "done" : step === i ? "active" : "pending";
    if (i === 2) return queryCardState;
    return finalizeCardState;
  };

  const activeLabel = (() => {
    if (step === 0) return "reading site";
    if (step === 1) return "generating prompts";
    if (step === 2) {
      const oLoading = openai === "loading" || openai === "pending";
      const gLoading = gemini === "loading" || gemini === "pending";
      const oDone = openai === "done";
      const gDone = gemini === "done";
      if (!oDone && !gDone) return "querying ChatGPT and Gemini";
      if (oDone && gLoading) return "querying Gemini";
      if (gDone && oLoading) return "querying ChatGPT";
      return PHASE_LABELS[currentPhase ?? "extracting_mentions"] ?? "finalizing";
    }
    if (step === 3) {
      return currentPhase && currentPhase !== "cells_running"
        ? PHASE_LABELS[currentPhase]
        : "finalizing";
    }
    return "done";
  })();

  return (
    <div
      className="rounded-[16px] border border-border bg-secondary p-7"
      style={{ boxShadow: "var(--card-shadow)" }}
      aria-live="polite"
      aria-busy={step < 4}
    >
      <div className="mb-4 flex items-baseline justify-between">
        <div>
          <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-subtle">
            Analyzing
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground">
            Building your visibility report
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">
            {step < 4 ? `Step ${Math.min(step + 1, 4)} of 4 · ${activeLabel}` : "Done"}
          </div>
        </div>
        <div className="font-mono text-4xl font-medium leading-none tracking-tighter text-foreground">
          {percent}
          <span className="text-lg text-muted-foreground">%</span>
        </div>
      </div>

      <div className="grid gap-2" style={{ gridTemplateColumns: "1fr 1fr 1.7fr 1fr" }}>
        {STEPS.map((s, i) => {
          const stepState = cardStateAt(i);
          const isQuery = s.key === "query";
          return (
            <div key={s.key} className="flex flex-col gap-2">
              <div
                className={cn(
                  "relative h-1 overflow-hidden rounded-[2px]",
                  stepState === "pending" ? "bg-surface-sunk" : "bg-lva-accent",
                )}
              >
                {stepState === "active" && (
                  <div
                    className="anim-shimmer absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(90deg, transparent, rgba(250,248,243,0.5), transparent)",
                    }}
                  />
                )}
              </div>
              <div className="flex items-center gap-2">
                <StepDot state={stepState} index={i + 1} />
                <div className="min-w-0">
                  <div
                    className={cn(
                      "text-[13px] font-medium",
                      stepState === "pending" ? "text-muted-foreground" : "text-foreground",
                    )}
                  >
                    {s.label}
                  </div>
                  <div className="truncate font-mono text-[11.5px] text-subtle">
                    {s.sub({ domain, currentPhase })}
                  </div>
                </div>
              </div>
              {isQuery && (
                <div className="mt-1 flex flex-col gap-1.5 pl-[30px]">
                  <ProviderSubRow label="ChatGPT" sub="with web search" state={openai} />
                  <ProviderSubRow label="Gemini" sub="with grounding" state={gemini} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {step < 4 && (
        <div className="mt-4 flex items-center gap-2.5 rounded-lg bg-surface-sunk px-3 py-2.5">
          <Zap size={13} className="shrink-0 text-lva-accent" />
          <span className="text-[12.5px] text-muted-foreground">
            Up to 3 analyses can run in parallel —{" "}
            <a
              href="/"
              className="font-medium text-foreground underline underline-offset-2 hover:no-underline"
            >
              go to home
            </a>{" "}
            to start another.
          </span>
        </div>
      )}
    </div>
  );
}

function ProviderSubRow({
  label,
  sub,
  state,
}: {
  label: string;
  sub: string;
  state: "pending" | "loading" | "done";
}) {
  const dotState: DotState = state === "done" ? "done" : state === "loading" ? "active" : "pending";
  return (
    <div className="flex items-center gap-2">
      <SubDot state={dotState} />
      <div className="min-w-0 flex items-baseline gap-2">
        <div
          className={cn(
            "text-[12px] font-medium",
            dotState === "pending" ? "text-muted-foreground" : "text-foreground",
          )}
        >
          {label}
        </div>
        <div className="truncate font-mono text-[11px] text-subtle">{sub}</div>
      </div>
    </div>
  );
}

function StepDot({ state, index }: { state: DotState; index: number }) {
  return (
    <div
      className={cn(
        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-medium",
        state === "done"
          ? "border-0 bg-lva-accent text-background"
          : state === "active"
            ? "border-[1.5px] border-lva-accent bg-transparent text-lva-accent"
            : "border-[1.5px] border-border bg-transparent text-subtle",
      )}
    >
      {state === "done" ? (
        <Check size={11} strokeWidth={3} />
      ) : state === "active" ? (
        <div className="anim-pulse h-[7px] w-[7px] rounded-full bg-lva-accent" />
      ) : (
        index
      )}
    </div>
  );
}

function SubDot({ state }: { state: DotState }) {
  return (
    <div
      className={cn(
        "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full",
        state === "done"
          ? "border-0 bg-lva-accent text-background"
          : state === "active"
            ? "border-[1.5px] border-lva-accent bg-transparent text-lva-accent"
            : "border-[1.5px] border-border bg-transparent text-subtle",
      )}
    >
      {state === "done" ? (
        <Check size={8} strokeWidth={3.5} />
      ) : state === "active" ? (
        <div className="anim-pulse h-[5px] w-[5px] rounded-full bg-lva-accent" />
      ) : null}
    </div>
  );
}
