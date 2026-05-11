import type { CellKey } from "@/types/analysis";
import type { LlmProvider } from "@/types/llm";

/** Round n/d to one decimal percent. Returns 0 if d is 0. */
export function pct(n: number, d: number): number {
  if (!d) return 0;
  return Math.round((n / d) * 1000) / 10;
}

/** Format a 0–100 ratio as a percentage string with optional decimal places. */
export function formatPercent(ratio: number, decimals = 1): string {
  return `${(ratio * 100).toFixed(decimals)}%`;
}

/** Build the cell key used to look up per-prompt-per-provider results. */
export function cellKey(promptId: string, provider: LlmProvider): CellKey {
  return `${promptId}:${provider}` as CellKey;
}
