"use client";

import { TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { validateBrand } from "@/lib/validation";
import type { GeneratedPrompt } from "@/types/prompts";

export type PreparedAnalysis = {
  url: string;
  brandGuess: string;
  brandConfidence: "high" | "medium" | "low";
  siteSummary: string;
  prompts: GeneratedPrompt[];
  scrapeFailed?: boolean;
};

const stageLabels: Record<GeneratedPrompt["stage"], string> = {
  awareness: "Awareness",
  consideration: "Consideration",
  decision: "Decision",
  problem: "Problem",
  solution: "Solution",
};

export function PrepareConfirmPanel({
  prepared,
  brand,
  setBrand,
  prompts,
  setPrompts,
}: {
  prepared: PreparedAnalysis;
  brand: string;
  setBrand: (v: string) => void;
  prompts: GeneratedPrompt[];
  setPrompts: React.Dispatch<React.SetStateAction<GeneratedPrompt[]>>;
}) {
  const brandError = brand.length > 0 ? validateBrand(brand) : null;

  function updatePrompt(id: string, text: string) {
    setPrompts((prev) => prev.map((p) => (p.id === id ? { ...p, text } : p)));
  }

  return (
    <div
      className="rounded-[16px] border border-border bg-background"
      style={{ boxShadow: "var(--card-shadow)" }}
    >
      <div className="border-b border-border px-7 py-5">
        <div className="text-[16px] font-semibold text-foreground">Confirm before we run</div>
        <div className="mt-1 text-[13px] text-muted-foreground">
          {prepared.scrapeFailed
            ? "Couldn't fully read the site — brand confidence is low. Tweak below if needed."
            : "Edit the brand or any prompt before kicking off the analysis."}
        </div>
      </div>

      <div className="flex flex-col gap-6 px-7 py-6">
        {prepared.scrapeFailed && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-[12px] border border-l-4 border-destructive bg-accent px-4 py-3.5"
          >
            <TriangleAlert
              size={18}
              strokeWidth={2}
              className="mt-0.5 shrink-0 text-destructive"
              aria-hidden
            />
            <div className="flex flex-col gap-1">
              <div className="text-[13.5px] font-semibold text-accent-foreground">
                We couldn't read this site
              </div>
              <p className="text-[13px] leading-relaxed text-accent-foreground">
                {prepared.siteSummary ||
                  "The page is unreachable or returned no content. Double-check the URL, or edit the brand and prompts below to run anyway."}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor="brand" className="text-[13px] font-medium text-foreground">
            Target brand
          </label>
          <input
            id="brand"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            aria-invalid={brandError !== null}
            aria-describedby={brandError ? "brand-error" : undefined}
            className={cn(
              "w-full rounded-[12px] border bg-background px-3 py-2 font-mono text-[14px] text-foreground outline-none focus:border-border-strong",
              brandError ? "border-destructive" : "border-border",
            )}
          />
          {brandError && (
            <p id="brand-error" role="alert" className="text-[12px] text-destructive">
              {brandError}
            </p>
          )}
          <p className="text-[12px] text-muted-foreground">
            Detected from <span className="font-mono text-foreground">{prepared.url}</span> ·{" "}
            <span className="ml-1 inline-block rounded-[4px] bg-secondary px-1.5 py-[1px] font-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-muted-foreground">
              {prepared.brandConfidence} confidence
            </span>
          </p>
        </div>

        {prepared.siteSummary && !prepared.scrapeFailed && (
          <p className="border-l-2 border-primary pl-3 text-[13px] italic text-muted-foreground">
            {prepared.siteSummary}
          </p>
        )}

        <div className="flex flex-col gap-3">
          <div className="text-[13px] font-medium text-foreground">Prompts (5)</div>
          {prompts.map((p) => (
            <div key={p.id} className="flex flex-col gap-1.5">
              <span className="self-start rounded-full bg-accent px-2 py-[3px] font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-accent-foreground">
                {stageLabels[p.stage]}
              </span>
              <textarea
                rows={2}
                value={p.text}
                onChange={(e) => updatePrompt(p.id, e.target.value)}
                className="w-full resize-y rounded-[12px] border border-border bg-background px-3 py-2 font-sans text-[13.5px] text-foreground outline-none focus:border-border-strong"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
