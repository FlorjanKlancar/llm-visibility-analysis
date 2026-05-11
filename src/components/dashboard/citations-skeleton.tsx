import { citationsCombinedRanking } from "@/lib/dashboard/adapters";
import { cn } from "@/lib/utils";
import type { AggregatesPayload } from "@/types/analysis";

type State = "pending" | "loading" | "done";

type Props = {
  state: State;
  citationDomains: AggregatesPayload["citationDomains"] | null;
};

export function CitationsSkeleton({ state, citationDomains }: Props) {
  const isReady = state === "done" && citationDomains !== null;
  const items =
    isReady && citationDomains
      ? citationsCombinedRanking(citationDomains).slice(0, 8)
      : Array.from({ length: 8 }).map((_, i) => ({
          domain: "",
          openai: 0,
          gemini: 0,
          total: 0,
          _placeholder: true,
          _i: i,
        }));

  return (
    <div
      className="rounded-[16px] border border-border bg-background p-5 transition-opacity duration-[400ms]"
      style={{ opacity: state === "pending" ? 0.5 : 1 }}
    >
      <div className="mb-3 flex items-baseline justify-between">
        <div>
          <div className="text-[14px] font-semibold text-foreground">Citations</div>
          <div className="mt-0.5 text-[12px] text-muted-foreground">
            {state === "done"
              ? "Domains the LLMs retrieved from"
              : state === "pending"
                ? "Will populate after LLM queries"
                : "Aggregating sources…"}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-3">
        {items.map((c, i) => {
          const showDomain = isReady && c.domain;
          return (
            <div key={c.domain || `ph-${i}`} className="flex items-center gap-2">
              <div className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[5px] bg-surface-sunk font-mono text-xs font-semibold text-muted-foreground">
                {showDomain ? c.domain.charAt(0).toUpperCase() : ""}
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className={cn(
                    "h-3.5 truncate font-mono text-[11.5px]",
                    showDomain
                      ? "bg-transparent text-foreground"
                      : "bg-surface-sunk text-transparent",
                  )}
                  style={{ borderRadius: 3 }}
                >
                  {showDomain ? c.domain : ""}
                </div>
                <div
                  className={cn(
                    "mt-1 h-3 w-15 text-[10.5px]",
                    showDomain
                      ? "bg-transparent text-muted-foreground"
                      : "bg-surface-sunk text-transparent",
                  )}
                  style={{ borderRadius: 3 }}
                >
                  {showDomain ? `${c.total} citations` : ""}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
