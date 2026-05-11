import type { AggregatesPayload } from "@/types/analysis";
import { ComparisonBars } from "./comparison-bars";

type Props = {
  aggregates: AggregatesPayload;
  brand: string;
  promptCount: number;
};

export function HeroStats({ aggregates, brand, promptCount }: Props) {
  const visOpenAI = aggregates.visibility.openai ?? 0;
  const visGemini = aggregates.visibility.gemini ?? 0;
  const visOverall =
    aggregates.visibility.overall ?? Math.round(((visOpenAI + visGemini) / 2) * 10) / 10;

  const totalA = aggregates.marketShare.openai.reduce((acc, e) => acc + e.count, 0);
  const totalB = aggregates.marketShare.gemini.reduce((acc, e) => acc + e.count, 0);
  const targetA = aggregates.marketShare.openai.find((e) => e.brand === brand)?.count ?? 0;
  const targetB = aggregates.marketShare.gemini.find((e) => e.brand === brand)?.count ?? 0;

  const display = (v: number) => Math.round(v * 10) / 10;

  return (
    <div className="grid gap-5" style={{ gridTemplateColumns: "1fr 1.5fr" }}>
      {/* Big number card */}
      <div
        className="flex flex-col gap-2.5 rounded-[16px] border border-border bg-secondary p-7"
        style={{ boxShadow: "var(--card-shadow)" }}
      >
        <Eyebrow>Overall visibility</Eyebrow>
        <div className="flex items-baseline gap-2">
          <div
            role="img"
            className="font-mono text-6xl font-medium leading-none tracking-[-0.04em] text-foreground"
            aria-label={`${display(visOverall)}% overall visibility`}
          >
            {display(visOverall)}
            <span className="text-3xl text-muted-foreground" aria-hidden>
              %
            </span>
          </div>
        </div>
        <div className="text-[13px] leading-[1.5] text-muted-foreground">
          <span className="font-medium text-foreground">{brand}</span> appears in{" "}
          <span className="font-medium text-foreground">{display(visOverall)}%</span> of all brand
          mentions across {promptCount} prompts on both LLMs.
        </div>

        <div className="mt-1 grid grid-cols-2 gap-4 border-t border-border pt-3">
          <MiniStat
            label="ChatGPT"
            value={`${display(visOpenAI)}%`}
            sub={`${targetA} of ${totalA} mentions`}
          />
          <MiniStat
            label="Gemini"
            value={`${display(visGemini)}%`}
            sub={`${targetB} of ${totalB} mentions`}
          />
        </div>
      </div>

      {/* Comparison bar chart */}
      <div className="flex flex-col gap-3.5 rounded-[16px] border border-border bg-background p-7">
        <div className="flex items-baseline justify-between">
          <Eyebrow>Brand share — top 6</Eyebrow>
          <Legend
            items={[
              ["ChatGPT", "var(--foreground)"],
              ["Gemini", "var(--lva-bar-alt)"],
            ]}
          />
        </div>
        <ComparisonBars
          openai={aggregates.marketShare.openai}
          gemini={aggregates.marketShare.gemini}
          brand={brand}
          max={6}
        />
      </div>
    </div>
  );
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-xs font-semibold uppercase tracking-wider text-subtle">{children}</div>
  );
}

function MiniStat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div>
      <div className="mb-1 text-[12px] text-muted-foreground">{label}</div>
      <div className="font-mono text-xl font-medium leading-none tracking-[-0.02em] text-foreground">
        {value}
      </div>
      <div className="mt-1 font-mono text-[11.5px] text-subtle">{sub}</div>
    </div>
  );
}

export function Legend({ items }: { items: Array<[string, string]> }) {
  return (
    <div className="flex gap-3 text-[11.5px] text-muted-foreground">
      {items.map(([label, color]) => (
        <div key={label} className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[2px]" style={{ background: color }} />
          {label}
        </div>
      ))}
    </div>
  );
}
