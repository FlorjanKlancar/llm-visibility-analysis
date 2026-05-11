import { LoaderCircle, Sparkles } from "lucide-react";
import { type FlatRecommendation, flattenRecommendations } from "@/lib/dashboard/adapters";
import type { Recommendations as RecsType } from "@/types/analysis";

type Props = {
  recs: RecsType | null;
};

const SEVERITY_COLOR: Record<FlatRecommendation["severity"], string> = {
  high: "var(--primary)",
  medium: "var(--warning)",
  low: "var(--muted-foreground)",
};

export function Recommendations({ recs }: Props) {
  const items = flattenRecommendations(recs);

  return (
    <div className="rounded-[16px] border border-border bg-secondary p-5">
      <div className="mb-3 flex items-baseline justify-between">
        <div>
          <div className="flex items-center gap-2 text-[14px] font-semibold text-foreground">
            <Sparkles size={14} strokeWidth={2} className="text-primary" />
            Recommendations
          </div>
          <div className="mt-0.5 text-[12px] text-muted-foreground">
            {recs?.summary ?? "Suggested next steps based on citation gaps"}
          </div>
        </div>
        {items.length > 0 && (
          <span className="font-mono text-[11.5px] text-muted-foreground">
            {items.length} total
          </span>
        )}
      </div>
      {items.length === 0 ? (
        <div className="text-[13px] text-muted-foreground">
          {recs ? (
            "No actionable recommendations."
          ) : (
            <span className="flex items-center gap-2">
              <LoaderCircle size={13} className="anim-spin shrink-0" aria-hidden />
              Generating recommendations…
            </span>
          )}
        </div>
      ) : (
        <div className="grid gap-2.5 md:grid-cols-2">
          {items.map((r, i) => (
            <RecCard key={`${r.title}-${i}`} r={r} />
          ))}
        </div>
      )}
    </div>
  );
}

function RecCard({ r }: { r: FlatRecommendation }) {
  const sevColor = SEVERITY_COLOR[r.severity];
  return (
    <div className="flex items-stretch gap-2.5 rounded-[14px] border border-border bg-background p-3.5">
      <div
        className="w-[5px] shrink-0 self-stretch rounded-full"
        style={{ background: sevColor }}
      />
      <div className="flex-1">
        <div className="mb-1 flex items-center gap-1.5">
          <span className="rounded-[3px] bg-secondary px-1.5 py-[1px] font-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-muted-foreground">
            {r.tag}
          </span>
          <span
            className="font-mono text-[10px] font-semibold uppercase tracking-[0.04em]"
            style={{ color: sevColor }}
          >
            {r.severity} priority
          </span>
        </div>
        <div className="mb-1 text-[13.5px] font-semibold text-foreground">{r.title}</div>
        <div className="text-[12.5px] leading-[1.5] text-muted-foreground">{r.detail}</div>
      </div>
    </div>
  );
}
