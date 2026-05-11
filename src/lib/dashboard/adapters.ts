import { cellKey as _cellKey } from "@/lib/format";
import type { PhaseName } from "@/lib/streaming/events";
import type {
  AggregatesPayload,
  CellMentions,
  CellResult,
  MarketShareEntry,
  MentionsExtraction,
  Recommendations,
} from "@/types/analysis";
import type { LlmProvider } from "@/types/llm";

export type FlatRecommendation = {
  id: string;
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
  tag: string;
};

export type RankedCitationDomain = {
  domain: string;
  openai: number;
  gemini: number;
  total: number;
};

export type DashboardCells = Record<string, CellResult>;

export function cellKey(promptId: string, provider: LlmProvider): string {
  return _cellKey(promptId, provider);
}

/** Convert a marketShare list into a brand→count map. */
export function marketShareToTotals(entries: MarketShareEntry[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of entries) out[e.brand] = e.count;
  return out;
}

/** Combined per-domain ranking across both providers. */
export function citationsCombinedRanking(
  citationDomains: AggregatesPayload["citationDomains"],
): RankedCitationDomain[] {
  const map = new Map<string, RankedCitationDomain>();
  for (const c of citationDomains.openai) {
    map.set(c.domain, { domain: c.domain, openai: c.count, gemini: 0, total: c.count });
  }
  for (const c of citationDomains.gemini) {
    const existing = map.get(c.domain);
    if (existing) {
      existing.gemini = c.count;
      existing.total += c.count;
    } else {
      map.set(c.domain, { domain: c.domain, openai: 0, gemini: c.count, total: c.count });
    }
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

/** Pull canonical-brand counts for a given prompt × provider out of MentionsExtraction. */
export function cellMentionsToBrandCounts(
  mentions: MentionsExtraction | null,
  promptId: string,
  provider: LlmProvider,
): Record<string, number> {
  if (!mentions) return {};
  const cell = mentions.perCell.find(
    (c: CellMentions) => c.promptId === promptId && c.provider === provider,
  );
  if (!cell) return {};
  const counts: Record<string, number> = {};
  for (const m of cell.mentions) {
    counts[m.canonicalBrand] = (counts[m.canonicalBrand] ?? 0) + 1;
  }
  return counts;
}

/** Flatten the structured Recommendations into a flat list of design cards. */
export function flattenRecommendations(recs: Recommendations | null): FlatRecommendation[] {
  if (!recs) return [];
  const out: FlatRecommendation[] = [];

  for (const [i, c] of recs.underrepresentedChannels.entries()) {
    out.push({
      id: `CHANNEL:${i}`,
      severity: c.priority,
      title: c.channel,
      detail: c.rationale,
      tag: "CHANNEL",
    });
  }
  for (const [i, d] of recs.highValueCitationsToTarget.entries()) {
    out.push({
      id: `CITATION:${i}`,
      severity: d.priority,
      title: d.domain,
      detail: d.suggestedAction,
      tag: "CITATION",
    });
  }
  for (const [i, g] of recs.contentGaps.entries()) {
    out.push({
      id: `GAP:${i}`,
      severity: "medium",
      title: g.topic,
      detail: g.rationale,
      tag: g.suggestedFormat.toUpperCase().replace(/_/g, " "),
    });
  }
  for (const [i, c] of recs.competitorWatch.entries()) {
    out.push({
      id: `COMPETITOR:${i}`,
      severity: "low",
      title: c.competitor,
      detail: c.note,
      tag: "COMPETITOR",
    });
  }

  const rank = (s: FlatRecommendation["severity"]) => (s === "high" ? 3 : s === "medium" ? 2 : 1);
  out.sort((a, b) => rank(b.severity) - rank(a.severity));
  return out;
}

export const FINALIZING_PHASES: readonly PhaseName[] = [
  "extracting_mentions",
  "computing_aggregates",
  "generating_recommendations",
  "persisting",
] as const;

export type LoadingStepState = {
  /** Active step index. 0..2 = early stages, 3 = finalizing (post-LLM phases), 4 = fully done. */
  step: 0 | 1 | 2 | 3 | 4;
  /** Done flags per provider for finer LLM-panel state. */
  openai: "pending" | "loading" | "done";
  gemini: "pending" | "loading" | "done";
  /** Currently executing phase (or null between phases / before start). */
  currentPhase: PhaseName | null;
  /** How many of the four post-LLM phases have completed. */
  finalizingPhasesDone: number;
};

/** Derive the loading-step state from real backend state instead of a synthetic timer. */
export function derivedLoadingStep(input: {
  cells: DashboardCells;
  promptIds: string[];
  aggregatesReady: boolean;
  mentionsReady: boolean;
  currentPhase: PhaseName | null;
  finishedPhases: Set<PhaseName>;
  running: boolean;
}): LoadingStepState {
  const {
    cells,
    promptIds,
    aggregatesReady,
    mentionsReady,
    currentPhase,
    finishedPhases,
    running,
  } = input;

  const cellsFor = (provider: LlmProvider) =>
    promptIds.map((id) => cells[cellKey(id, provider)] ?? { status: "pending" });

  const o = cellsFor("openai");
  const g = cellsFor("gemini");

  const allTerminal = (cs: CellResult[]) =>
    cs.length > 0 && cs.every((c) => c.status === "done" || c.status === "error");
  const anyActive = (cs: CellResult[]) => cs.some((c) => c.status === "running");
  const anyStarted = (cs: CellResult[]) =>
    cs.some((c) => c.status === "running" || c.status === "done" || c.status === "error");

  const openaiDone = allTerminal(o);
  const geminiDone = allTerminal(g);
  const openaiActive = !openaiDone && anyActive(o);
  const geminiActive = !geminiDone && anyActive(g);
  const anyCellStarted = anyStarted([...o, ...g]);

  const finalizingPhasesDone = FINALIZING_PHASES.reduce(
    (n, p) => (finishedPhases.has(p) ? n + 1 : n),
    0,
  );

  const inFinalizing =
    aggregatesReady ||
    mentionsReady ||
    finishedPhases.has("cells_running") ||
    finalizingPhasesDone > 0 ||
    (currentPhase !== null && currentPhase !== "cells_running");

  let step: LoadingStepState["step"] = 0;
  if (promptIds.length > 0) step = 1;
  if (anyCellStarted) step = 2;
  if (inFinalizing) step = 3;
  if (!running) step = 4;

  return {
    step,
    openai: openaiDone ? "done" : openaiActive ? "loading" : "pending",
    gemini: geminiDone ? "done" : geminiActive ? "loading" : "pending",
    currentPhase,
    finalizingPhasesDone,
  };
}
