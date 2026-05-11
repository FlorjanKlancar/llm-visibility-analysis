"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";
import type { MarketShareEntry } from "@/types/analysis";

type Props = {
  openai: MarketShareEntry[];
  gemini: MarketShareEntry[];
  brand: string;
  max?: number;
};

type Row = {
  brand: string;
  a: number;
  b: number;
  aPct: number;
  bPct: number;
  sum: number;
};

function pct(n: number, d: number): number {
  if (!d) return 0;
  return Math.round((n / d) * 1000) / 10;
}

export function ComparisonBars({ openai, gemini, brand, max = 6 }: Props) {
  const merged = useMemo<Row[]>(() => {
    const totalsA: Record<string, number> = {};
    const totalsB: Record<string, number> = {};
    let totalA = 0;
    let totalB = 0;
    for (const e of openai) {
      totalsA[e.brand] = e.count;
      totalA += e.count;
    }
    for (const e of gemini) {
      totalsB[e.brand] = e.count;
      totalB += e.count;
    }
    const all = new Set([...Object.keys(totalsA), ...Object.keys(totalsB)]);
    const rows: Row[] = [...all].map((b) => {
      const a = totalsA[b] || 0;
      const bv = totalsB[b] || 0;
      return {
        brand: b,
        a,
        b: bv,
        aPct: pct(a, totalA),
        bPct: pct(bv, totalB),
        sum: a + bv,
      };
    });
    rows.sort((x, y) => y.sum - x.sum);
    return rows.slice(0, max);
  }, [openai, gemini, max]);

  if (merged.length === 0) {
    return <div className="text-[13px] text-muted-foreground">No mention data yet.</div>;
  }

  const maxPct = Math.max(...merged.map((r) => Math.max(r.aPct, r.bPct, 0.001)));

  return (
    <div className="flex flex-col gap-2">
      {merged.map((r) => {
        const isTarget = r.brand === brand;
        return (
          <div
            key={r.brand}
            className="grid items-center gap-2.5"
            style={{ gridTemplateColumns: "110px 1fr 1fr" }}
          >
            <div
              className={cn(
                "flex items-center gap-1.5 truncate text-[12.5px]",
                isTarget ? "font-semibold text-lva-accent" : "font-medium text-foreground",
              )}
              title={r.brand}
            >
              {isTarget && (
                <span className="inline-block h-[5px] w-[5px] shrink-0 rounded-full bg-lva-accent" />
              )}
              <span className="truncate">{r.brand}</span>
            </div>
            <BarRow pct={r.aPct} maxPct={maxPct} value={r.a} kind="bar" highlight={isTarget} />
            <BarRow pct={r.bPct} maxPct={maxPct} value={r.b} kind="bar-alt" highlight={isTarget} />
          </div>
        );
      })}
    </div>
  );
}

function BarRow({
  pct: pctVal,
  maxPct,
  value,
  kind,
  highlight,
}: {
  pct: number;
  maxPct: number;
  value: number;
  kind: "bar" | "bar-alt";
  highlight: boolean;
}) {
  const w = maxPct ? (pctVal / maxPct) * 100 : 0;
  const fillClass = highlight
    ? "bg-lva-accent"
    : kind === "bar"
      ? "bg-foreground"
      : "bg-lva-bar-alt";

  return (
    <div className="group relative flex items-center gap-2">
      <div className="relative h-3.5 flex-1 overflow-hidden rounded-[3px] bg-surface-sunk">
        <div
          className={cn("h-full", fillClass)}
          style={{
            width: `${w}%`,
            transition: "width 0.6s cubic-bezier(.2,.8,.2,1)",
          }}
        />
      </div>
      <div className="w-12 text-right font-mono tabular-nums text-[11.5px] text-muted-foreground">
        {pctVal}%
      </div>
      <div
        className="pointer-events-none absolute z-10 hidden whitespace-nowrap rounded-[4px] bg-foreground px-2 py-1 font-mono text-[11px] text-background group-hover:block"
        style={{ bottom: "calc(100% + 6px)", left: 0 }}
      >
        {value} mentions · {pctVal}% share
      </div>
    </div>
  );
}
