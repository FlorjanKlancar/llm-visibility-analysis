import { cellKey, cellMentionsToBrandCounts } from "@/lib/dashboard/adapters";
import { pct } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CellResult, MentionsExtraction } from "@/types/analysis";
import type { Citation } from "@/types/llm";
import type { GeneratedPrompt } from "@/types/prompts";

type Props = {
  prompt: GeneratedPrompt;
  cells: Record<string, CellResult>;
  mentions: MentionsExtraction | null;
  brand: string;
};

function safeDomain(url: string): string {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function PromptCard({ prompt, cells, mentions, brand }: Props) {
  const openaiCell = cells[cellKey(prompt.id, "openai")];
  const geminiCell = cells[cellKey(prompt.id, "gemini")];

  const openaiMentions = cellMentionsToBrandCounts(mentions, prompt.id, "openai");
  const geminiMentions = cellMentionsToBrandCounts(mentions, prompt.id, "gemini");

  return (
    <div className="rounded-[16px] border border-border bg-background p-5">
      <div className="mb-3.5 flex items-start gap-2.5">
        <span className="mt-0.5 shrink-0 rounded-full bg-accent px-2 py-[3px] font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-accent-foreground">
          {prompt.stage}
        </span>
        <div className="flex-1">
          <div className="text-[14.5px] font-medium text-foreground">{prompt.text}</div>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <PromptSide llm="ChatGPT" cell={openaiCell} mentions={openaiMentions} brand={brand} />
        <PromptSide llm="Gemini" cell={geminiCell} mentions={geminiMentions} brand={brand} />
      </div>
    </div>
  );
}

function PromptSide({
  llm,
  cell,
  mentions,
  brand,
}: {
  llm: "ChatGPT" | "Gemini";
  cell: CellResult | undefined;
  mentions: Record<string, number>;
  brand: string;
}) {
  const total = Object.values(mentions).reduce((a, b) => a + b, 0);
  const target = mentions[brand] || 0;
  const visible = pct(target, total);
  const sorted = Object.entries(mentions).sort((a, b) => b[1] - a[1]);
  const citations: Citation[] = cell?.status === "done" ? cell.citations : [];

  return (
    <div className="rounded-[14px] border border-border bg-secondary p-3.5">
      <div className="mb-2.5 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-foreground">
          <LLMIcon llm={llm} />
          {llm}
        </div>
        {(() => {
          const isError = cell?.status === "error";
          const isPending = cell?.status !== "done" && !isError;
          const statusLabel = isError
            ? "errored"
            : isPending
              ? "pending"
              : target
                ? `${visible}% you`
                : "not mentioned";
          const badgeCn = isError
            ? "bg-destructive/15 text-destructive"
            : isPending
              ? "bg-warning/15 text-warning"
              : target
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "bg-surface-sunk text-muted-foreground";
          return (
            <div
              className={cn(
                "rounded-[4px] px-1.5 py-[2px] font-mono text-[11.5px] font-medium",
                badgeCn,
              )}
            >
              {statusLabel}
            </div>
          );
        })()}
      </div>

      {cell?.status === "error" ? (
        <div className="text-[12px] text-muted-foreground">{cell.error}</div>
      ) : (
        <>
          <div className="mb-2.5 flex flex-wrap gap-1">
            {sorted.length === 0 && cell?.status === "done" && (
              <span className="text-[11.5px] text-muted-foreground">No brands extracted.</span>
            )}
            {sorted.map(([b, n]) => {
              const isTarget = b === brand;
              return (
                <span
                  key={b}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-1.5 py-[2px] text-[11.5px]",
                    isTarget
                      ? "border-lva-accent bg-lva-accent font-semibold text-background"
                      : "border-border bg-background font-medium text-foreground",
                  )}
                >
                  {b}
                  <span
                    className={cn(
                      "font-mono text-[10px]",
                      isTarget ? "text-white/70" : "text-subtle",
                    )}
                  >
                    ×{n}
                  </span>
                </span>
              );
            })}
          </div>

          <div className="mb-1.5 mt-2.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-subtle">
            Cited sources ({citations.length})
          </div>
          <div className="flex flex-wrap gap-1">
            {citations.length === 0 && (
              <span className="text-[11.5px] text-muted-foreground">No citations.</span>
            )}
            {citations.slice(0, 12).map((c) => (
              <a
                key={c.url}
                href={c.url}
                target="_blank"
                rel="noreferrer"
                className="rounded-[4px] border border-border bg-background px-1.5 py-[2px] font-mono text-[10.5px] text-muted-foreground hover:text-foreground transition-colors"
              >
                {safeDomain(c.url)}
              </a>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function LLMIcon({ llm }: { llm: "ChatGPT" | "Gemini" }) {
  if (llm === "ChatGPT") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="12" cy="12" r="3" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2 L13.5 9.5 L21 11 L13.5 12.5 L12 20 L10.5 12.5 L3 11 L10.5 9.5 Z"
        fill="currentColor"
      />
    </svg>
  );
}
