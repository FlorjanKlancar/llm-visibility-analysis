import { citationsCombinedRanking } from "@/lib/dashboard/adapters";
import type { AggregatesPayload } from "@/types/analysis";

type Props = {
  citationDomains: AggregatesPayload["citationDomains"];
};

const GRID = "minmax(0, 1fr) 100px 100px 100px 200px";

export function CitationsTable({ citationDomains }: Props) {
  const rows = citationsCombinedRanking(citationDomains);
  const max = rows[0]?.total ?? 1;

  return (
    <div className="overflow-hidden rounded-[16px] border border-border bg-background">
      <div
        className="grid items-center gap-2.5 border-b border-border bg-secondary px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.04em] text-subtle"
        style={{ gridTemplateColumns: GRID }}
      >
        <div>Domain</div>
        <div className="text-right">ChatGPT</div>
        <div className="text-right">Gemini</div>
        <div className="text-right">Total</div>
        <div>Distribution</div>
      </div>
      {rows.length === 0 ? (
        <div className="px-5 py-3 text-[13px] text-muted-foreground">No citations yet.</div>
      ) : (
        rows.map((c) => (
          <div
            key={c.domain}
            className="grid items-center gap-2.5 border-b border-border px-5 py-2.5 text-[13px]"
            style={{ gridTemplateColumns: GRID }}
          >
            <div className="min-w-0 truncate font-mono text-foreground" title={c.domain}>
              {c.domain}
            </div>
            <div className="text-right font-mono text-foreground">{c.openai}</div>
            <div className="text-right font-mono text-foreground">{c.gemini}</div>
            <div className="text-right font-mono font-semibold text-foreground">{c.total}</div>
            <div
              className="flex h-2 overflow-hidden rounded-[2px] bg-surface-sunk"
              style={{
                width: `${(c.total / max) * 100}%`,
                minWidth: 30,
              }}
            >
              <div className="bg-foreground" style={{ flex: c.openai }} />
              <div className="bg-lva-bar-alt" style={{ flex: c.gemini }} />
            </div>
          </div>
        ))
      )}
    </div>
  );
}
