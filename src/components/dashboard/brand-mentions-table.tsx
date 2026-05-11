"use client";

import { ArrowDown, ArrowUpDown, BarChart2 } from "lucide-react";
import { type KeyboardEvent, useMemo, useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { pct } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AggregatesPayload } from "@/types/analysis";

type Props = {
  aggregates: AggregatesPayload;
  brand: string;
};

type Row = {
  brand: string;
  openai: number;
  gemini: number;
  total: number;
  sharePct: number;
};

type SortKey = "openai" | "gemini" | "total" | "sharePct";

const COLS: { key: string; label: string; width: string; align?: "left" | "right" }[] = [
  { key: "rank", label: "#", width: "32px", align: "right" },
  { key: "brand", label: "Brand", width: "minmax(0, 1fr)" },
  { key: "openai", label: "ChatGPT", width: "80px", align: "right" },
  { key: "gemini", label: "Gemini", width: "80px", align: "right" },
  { key: "total", label: "Total", width: "60px", align: "right" },
  { key: "sharePct", label: "Share", width: "120px" },
];

const SORTABLE: ReadonlySet<string> = new Set<SortKey>(["openai", "gemini", "total", "sharePct"]);

export function BrandMentionsTable({ aggregates, brand }: Props) {
  const [sortBy, setSortBy] = useState<SortKey>("total");

  const totals = useMemo(() => {
    const openaiByBrand = new Map<string, number>();
    const geminiByBrand = new Map<string, number>();
    let totalA = 0;
    let totalB = 0;
    for (const e of aggregates.marketShare.openai) {
      openaiByBrand.set(e.brand, e.count);
      totalA += e.count;
    }
    for (const e of aggregates.marketShare.gemini) {
      geminiByBrand.set(e.brand, e.count);
      totalB += e.count;
    }
    const allBrands = new Set([...openaiByBrand.keys(), ...geminiByBrand.keys()]);
    const totalAll = totalA + totalB;
    const rows: Row[] = [...allBrands].map((b) => {
      const o = openaiByBrand.get(b) ?? 0;
      const g = geminiByBrand.get(b) ?? 0;
      const t = o + g;
      return { brand: b, openai: o, gemini: g, total: t, sharePct: pct(t, totalAll) };
    });
    return { rows, totalAll };
  }, [aggregates]);

  const rows = useMemo(() => {
    const sorted = [...totals.rows];
    sorted.sort((x, y) => (y[sortBy] || 0) - (x[sortBy] || 0) || x.brand.localeCompare(y.brand));
    return sorted;
  }, [totals.rows, sortBy]);

  const maxShare = Math.max(...rows.map((r) => r.sharePct), 0.001);
  const gridTemplate = COLS.map((c) => c.width).join(" ");

  const renderRow = (r: Row, idx: number) => {
    const isTarget = r.brand === brand;
    return (
      <div
        key={r.brand}
        className={cn(
          "grid items-center gap-2.5 border-b border-border px-5 py-2.5 text-[13px]",
          isTarget ? "bg-accent" : "bg-transparent",
        )}
        style={{ gridTemplateColumns: gridTemplate }}
      >
        <div className="text-right font-mono text-[11px] text-subtle">{idx + 1}</div>
        <div
          className={cn(
            "flex min-w-0 items-center gap-1.5",
            isTarget ? "font-semibold text-accent-foreground" : "font-medium text-foreground",
          )}
        >
          <BrandDot brand={r.brand} isTarget={isTarget} />
          <Tooltip>
            <TooltipTrigger
              render={(props) => (
                <span {...props} className="min-w-0 flex-1 truncate cursor-default">
                  {r.brand}
                </span>
              )}
            />
            <TooltipContent>{r.brand}</TooltipContent>
          </Tooltip>
          {isTarget && (
            <span className="shrink-0 rounded-[3px] bg-lva-accent px-1 py-[1px] font-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-background">
              You
            </span>
          )}
        </div>
        <div className="text-right font-mono text-[12.5px] text-foreground">{r.openai}</div>
        <div className="text-right font-mono text-[12.5px] text-foreground">{r.gemini}</div>
        <div className="text-right font-mono text-[12.5px] font-medium text-foreground">
          {r.total}
        </div>
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-sunk">
            <div
              className={cn("h-full", isTarget ? "bg-lva-accent" : "bg-foreground")}
              style={{
                width: `${(r.sharePct / maxShare) * 100}%`,
                opacity: isTarget ? 1 : 0.85,
                transition: "width 0.6s cubic-bezier(.2,.8,.2,1)",
              }}
            />
          </div>
          <span className="w-[38px] text-right font-mono text-[11px] text-muted-foreground">
            {r.sharePct}%
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full max-h-[640px] flex-col overflow-hidden rounded-[16px] border border-border bg-background">
      <div className="flex items-baseline justify-between border-b border-border px-5 py-3">
        <div>
          <div className="text-[14px] font-semibold text-foreground">Brand mentions</div>
          <div className="mt-0.5 text-[12px] text-muted-foreground">
            {rows.length} brands across {totals.totalAll} mentions
          </div>
        </div>
        <div className="text-[12px] text-muted-foreground">
          Sort:{" "}
          <span className="font-medium text-foreground">
            {COLS.find((c) => c.key === sortBy)?.label}
          </span>
        </div>
      </div>

      <div
        className="grid items-center gap-2.5 border-b border-border bg-secondary px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-subtle"
        style={{ gridTemplateColumns: gridTemplate }}
      >
        {COLS.map((c) => {
          const sortable = SORTABLE.has(c.key);
          const isSorted = sortBy === (c.key as SortKey);
          return (
            <div
              key={c.key}
              {...(sortable && {
                onClick: () => setSortBy(c.key as SortKey),
                onKeyDown: (e: KeyboardEvent) => e.key === "Enter" && setSortBy(c.key as SortKey),
                role: "columnheader",
                tabIndex: 0,
                "aria-sort": isSorted ? "descending" : "none",
              })}
              className={cn(isSorted ? "text-foreground" : "text-subtle")}
              style={{
                textAlign: c.align ?? "left",
                cursor: sortable ? "pointer" : "default",
              }}
            >
              {c.label}
              {sortable && (
                <span className="ml-1 inline-flex select-none" aria-hidden>
                  {isSorted ? <ArrowDown size={10} /> : <ArrowUpDown size={10} />}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <ScrollArea className="flex-1 min-h-0" viewportClassName="h-full">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-muted-foreground">
            <BarChart2 size={24} strokeWidth={1.5} className="opacity-40" aria-hidden />
            <span className="text-[13px]">No data found</span>
          </div>
        ) : (
          rows.map((r, i) => renderRow(r, i))
        )}
      </ScrollArea>
    </div>
  );
}

function BrandDot({ brand, isTarget }: { brand: string; isTarget: boolean }) {
  const letter = brand.charAt(0).toUpperCase();
  return (
    <span
      className={cn(
        "inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[4px] font-mono text-xs font-semibold",
        isTarget ? "bg-lva-accent text-background" : "bg-surface-sunk text-muted-foreground",
      )}
    >
      {letter}
    </span>
  );
}
