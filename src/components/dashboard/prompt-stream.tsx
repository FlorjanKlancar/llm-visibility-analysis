import { Skeleton } from "@/components/ui/skeleton";
import type { GeneratedPrompt } from "@/types/prompts";

type Props = {
  prompts: GeneratedPrompt[];
  active: boolean;
};

export function PromptStream({ prompts }: Props) {
  const total = prompts.length;
  const revealed = total; // real flow ships all prompts in `meta` immediately
  const placeholders = Math.max(5 - total, 0);

  return (
    <div
      className="rounded-[16px] border border-border bg-background p-5 transition-opacity duration-300"
      style={{ opacity: total === 0 ? 0.6 : 1 }}
    >
      <div className="mb-3 flex items-baseline justify-between">
        <div>
          <div className="text-[14px] font-semibold text-foreground">Generated prompts</div>
          <div className="mt-0.5 text-[12px] text-muted-foreground">
            5 buyer-intent prompts derived from site content
          </div>
        </div>
        <div className="font-mono text-[11.5px] text-muted-foreground">
          {revealed} / {Math.max(total, 5)}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
        {prompts.map((p) => (
          <div
            key={p.id}
            className="anim-slidein flex items-center gap-2.5 rounded-[14px] border border-border bg-secondary px-3 py-2.5 text-[13px] text-foreground"
          >
            <span className="shrink-0 rounded-full bg-accent px-1.5 py-[2px] font-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-accent-foreground">
              {p.stage}
            </span>
            <span className="truncate" title={p.text}>
              {p.text}
            </span>
          </div>
        ))}
        {Array.from({ length: placeholders }, (_, i) => `ph-${i}`).map((key) => (
          <SkeletonRow key={key} />
        ))}
      </div>
    </div>
  );
}

function SkeletonRow() {
  return (
    <div className="flex items-center gap-2.5 rounded-[14px] border border-border bg-secondary px-3 py-2.5">
      <Skeleton className="h-3.5 w-[60px] rounded-full" />
      <Skeleton className="h-3 flex-1" />
    </div>
  );
}
