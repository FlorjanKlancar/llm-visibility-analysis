import { Check, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AggregatesPayload } from "@/types/analysis";

type State = "pending" | "loading" | "done";

type Props = {
  llm: "ChatGPT" | "Gemini";
  state: State;
  /** marketShare entries for this provider (empty until aggregates land). */
  marketShare?: AggregatesPayload["marketShare"]["openai"];
  brand: string;
  cellsDone: number;
  cellsTotal: number;
};

function pct(n: number, d: number): number {
  if (!d) return 0;
  return Math.round((n / d) * 1000) / 10;
}

export function LLMPanel({ llm, state, marketShare, brand, cellsDone, cellsTotal }: Props) {
  const isReady = state === "loading" || state === "done";
  const total = (marketShare ?? []).reduce((acc, e) => acc + e.count, 0);
  const top = (marketShare ?? []).slice(0, 5).map((e) => ({
    b: e.brand,
    v: pct(e.count, total),
    mine: e.brand === brand,
  }));
  // Always render 5 rows. If we don't have data yet, fall back to nameless rows.
  const placeholderCount = Math.max(5 - top.length, 0);

  return (
    <div
      className="relative rounded-[16px] border border-border bg-background p-5 transition-opacity duration-[400ms]"
      style={{ opacity: state === "pending" ? 0.5 : 1 }}
    >
      <div className="mb-3.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <LLMIconBox llm={llm} active={state === "loading"} />
          <div>
            <div className="text-[14px] font-semibold text-foreground">{llm}</div>
            <div className="font-mono text-[11.5px] text-muted-foreground">
              {state === "pending" && "queued"}
              {state === "loading" && `querying ${cellsTotal} prompts…`}
              {state === "done" && `complete · ${cellsDone}/${cellsTotal}`}
            </div>
          </div>
        </div>
        {state === "loading" && <Spinner />}
        {state === "done" && (
          <div className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-lva-accent text-background">
            <Check size={12} strokeWidth={3} />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        {top.map((row, i) => (
          <SkeletonBar key={row.b} row={row} state={state} delay={i * 90} isReady={isReady} />
        ))}
        {Array.from({ length: placeholderCount }, (_, i) => ({
          key: `ph-${i}`,
          delay: (top.length + i) * 90,
        })).map(({ key, delay }) => (
          <SkeletonBar
            key={key}
            row={{ b: "", v: 0, mine: false }}
            state={state}
            delay={delay}
            isReady={false}
          />
        ))}
      </div>
    </div>
  );
}

function SkeletonBar({
  row,
  state,
  delay,
  isReady,
}: {
  row: { b: string; v: number; mine: boolean };
  state: State;
  delay: number;
  isReady: boolean;
}) {
  const max = 100;
  const w = (row.v / max) * 100;
  const showBar = state === "done" && isReady && row.v > 0;
  const labelRevealed = isReady && row.b;

  return (
    <div className="grid items-center gap-2.5" style={{ gridTemplateColumns: "92px 1fr 36px" }}>
      <div
        className={cn(
          "text-[12.5px] truncate",
          row.mine
            ? "font-semibold text-lva-accent"
            : labelRevealed
              ? "font-medium text-foreground"
              : "font-medium text-transparent",
          labelRevealed ? "bg-transparent" : "bg-surface-sunk",
        )}
        style={{ borderRadius: 3 }}
      >
        {row.b || "placeholder"}
      </div>
      <div className="relative h-3.5 overflow-hidden rounded-[3px] bg-surface-sunk">
        {state === "pending" && (
          <div
            className="anim-shimmer absolute inset-0"
            style={{
              background: "linear-gradient(90deg, transparent, var(--border), transparent)",
            }}
          />
        )}
        {state === "loading" && !isReady && (
          <div
            className="anim-shimmer absolute inset-0"
            style={{
              background: "linear-gradient(90deg, transparent, var(--border), transparent)",
            }}
          />
        )}
        {showBar && (
          <div
            className={cn("anim-bar-fill h-full", row.mine ? "bg-lva-accent" : "bg-foreground")}
            style={{
              width: `${w}%`,
              animationDelay: `${delay}ms`,
            }}
          />
        )}
      </div>
      <div
        className={cn(
          "text-right font-mono text-[11.5px]",
          showBar ? "bg-transparent text-muted-foreground" : "bg-surface-sunk text-transparent",
        )}
        style={{ borderRadius: 3 }}
      >
        {showBar ? `${row.v}%` : "…"}
      </div>
    </div>
  );
}

function LLMIconBox({ llm, active }: { llm: "ChatGPT" | "Gemini"; active: boolean }) {
  return (
    <div className="relative flex h-7 w-7 items-center justify-center rounded-[6px] border border-border bg-secondary">
      {llm === "ChatGPT" ? (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          role="img"
          aria-label="ChatGPT"
        >
          <title>ChatGPT</title>
          <circle cx="12" cy="12" r="10" />
          <circle cx="12" cy="12" r="3" fill="currentColor" />
        </svg>
      ) : (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="currentColor"
          role="img"
          aria-label="Gemini"
        >
          <title>Gemini</title>
          <path d="M12 2 L13.5 9.5 L21 11 L13.5 12.5 L12 20 L10.5 12.5 L3 11 L10.5 9.5 Z" />
        </svg>
      )}
      {active && (
        <div
          className="anim-pulse absolute rounded-[8px]"
          style={{
            inset: -2,
            border: "1.5px solid var(--lva-accent)",
            animationDuration: "1.2s",
          }}
        />
      )}
    </div>
  );
}

function Spinner() {
  return <LoaderCircle size={14} strokeWidth={3} className="anim-spin text-lva-accent" />;
}
