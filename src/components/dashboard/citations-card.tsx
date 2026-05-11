import { SearchX } from "lucide-react";
import type { ComponentType } from "react";
import { GeminiIcon } from "@/components/icons/gemini-icon";
import { OpenaiIcon } from "@/components/icons/openai-icon";
import { ScrollArea } from "@/components/ui/scroll-area";
import { citationsCombinedRanking, type RankedCitationDomain } from "@/lib/dashboard/adapters";
import type { AggregatesPayload } from "@/types/analysis";
import { Legend } from "./hero-stats";

type Props = {
  citationDomains: AggregatesPayload["citationDomains"];
};

export function CitationsCard({ citationDomains }: Props) {
  const ranked = citationsCombinedRanking(citationDomains);
  const top = ranked.slice(0, 9);
  const max = top[0]?.total ?? 1;

  return (
    <div className="flex h-full max-h-[640px] flex-col overflow-hidden rounded-[16px] border border-border bg-background">
      <div className="flex items-baseline justify-between border-b border-border px-5 py-3">
        <div>
          <div className="text-[14px] font-semibold text-foreground">Top citations</div>
          <div className="mt-0.5 text-[12px] text-muted-foreground">
            Where the LLMs got their answers
          </div>
        </div>
        <Legend
          items={[
            ["ChatGPT", "var(--foreground)"],
            ["Gemini", "var(--lva-bar-alt)"],
          ]}
        />
      </div>
      <ScrollArea className="flex-1 min-h-0" viewportClassName="h-full">
        <div className="px-5 pb-5 pt-1">
          {top.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-muted-foreground">
              <SearchX size={24} strokeWidth={1.5} className="opacity-40" aria-hidden />
              <span className="text-[13px]">No citations found</span>
            </div>
          ) : (
            top.map((c) => <CitationRow key={c.domain} c={c} max={max} />)
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

function CitationRow({ c, max }: { c: RankedCitationDomain; max: number }) {
  const aPct = (c.openai / max) * 100;
  const bPct = (c.gemini / max) * 100;
  return (
    <div className="border-b border-border py-2">
      <div className="truncate font-mono text-[12.5px] font-medium text-foreground">{c.domain}</div>
      <div className="mt-1 flex flex-col gap-[3px]">
        <BarRow pct={aPct} count={c.openai} color="var(--foreground)" Icon={OpenaiIcon} />
        <BarRow pct={bPct} count={c.gemini} color="var(--lva-bar-alt)" Icon={GeminiIcon} />
      </div>
    </div>
  );
}

function BarRow({
  pct,
  count,
  color,
  Icon,
}: {
  pct: number;
  count: number;
  color: string;
  Icon: ComponentType<{ size?: number; color?: string }>;
}) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex w-4 shrink-0 items-center justify-center">
        <Icon size={16} color={color} />
      </div>
      <div className="h-1 flex-1 overflow-hidden rounded-[2px] bg-surface-sunk">
        <div
          className="h-full"
          style={{ width: `${pct}%`, background: color, transition: "width .5s" }}
        />
      </div>
      <div className="w-6 text-right font-mono text-[11px] font-medium tabular-nums text-foreground">
        {count}
      </div>
    </div>
  );
}
