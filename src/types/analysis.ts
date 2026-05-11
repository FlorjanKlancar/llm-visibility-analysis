import { z } from "zod";
import type { Citation, LlmProvider } from "./llm";
import type { GeneratedPrompt } from "./prompts";

export type CellKey = `${string}:${LlmProvider}`;

export type CellResult =
  | { status: "pending" }
  | { status: "running"; startedAt: number }
  | {
      status: "done";
      answerText: string;
      citations: Citation[];
      latencyMs: number;
    }
  | { status: "error"; error: string };

export type BrandMention = {
  canonicalBrand: string;
  surfaceForms: string[];
  confidence: number;
};

export type CellMentions = {
  promptId: string;
  provider: LlmProvider;
  mentions: BrandMention[];
};

export type MentionsExtraction = {
  perCell: CellMentions[];
  canonicalBrands: string[];
};

export type MarketShareEntry = {
  brand: string;
  count: number;
  percent: number;
};

export type CitationGroup = {
  domain: string;
  count: number;
  urls: string[];
};

export type AggregatesPayload = {
  visibility: {
    openai: number | null;
    gemini: number | null;
    overall: number | null;
  };
  marketShare: {
    openai: MarketShareEntry[];
    gemini: MarketShareEntry[];
    combined: MarketShareEntry[];
  };
  citationDomains: {
    openai: CitationGroup[];
    gemini: CitationGroup[];
  };
};

export const recommendationsSchema = z.object({
  summary: z.string(),
  underrepresentedChannels: z.array(
    z.object({
      channel: z.string(),
      rationale: z.string(),
      priority: z.enum(["high", "medium", "low"]),
      evidence: z.array(
        z.object({
          promptId: z.string().nullable(),
          citationDomain: z.string().nullable(),
        }),
      ),
    }),
  ),
  highValueCitationsToTarget: z.array(
    z.object({
      domain: z.string(),
      appearancesInCompetitorAnswers: z.number(),
      suggestedAction: z.string(),
      priority: z.enum(["high", "medium", "low"]),
    }),
  ),
  contentGaps: z.array(
    z.object({
      topic: z.string(),
      relatedPromptId: z.string().nullable(),
      suggestedFormat: z.enum([
        "comparison_post",
        "tutorial",
        "review_solicitation",
        "docs_page",
        "reddit_thread",
        "youtube_video",
        "other",
      ]),
      rationale: z.string(),
    }),
  ),
  competitorWatch: z.array(
    z.object({
      competitor: z.string(),
      mentionedInBothLlms: z.boolean(),
      mentionShare: z.number(),
      note: z.string(),
    }),
  ),
});

export type Recommendations = z.infer<typeof recommendationsSchema>;

export type AnalysisMeta = {
  url: string;
  brand: string;
  prompts: GeneratedPrompt[];
  startedAt: string;
  finishedAt?: string;
};

export type AnalysisResult = {
  meta: AnalysisMeta;
  cells: Record<CellKey, CellResult>;
  mentions?: MentionsExtraction;
  aggregates?: AggregatesPayload;
  recommendations?: Recommendations;
  analysisError?: string;
};
