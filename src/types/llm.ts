export type LlmProvider = "openai" | "gemini";

export type Citation = {
  url: string;
  title?: string;
};

export type NormalizedCitation = {
  fullUrl: string;
  domain: string;
  title?: string;
};

export type LlmAnswer = {
  text: string;
  citations: Citation[];
  latencyMs: number;
};
