export const MODELS = {
  openaiMain: process.env.OPENAI_MODEL_MAIN ?? "gpt-4.1",
  openaiJudge: process.env.OPENAI_MODEL_JUDGE ?? "gpt-4.1-mini",
  gemini: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
} as const;

export const TIMEOUTS = {
  llmCellMs: 60_000,
  scrapeMs: 15_000,
  totalAnalysisMs: 120_000,
} as const;

export const LIMITS = {
  scrapeMaxBytes: 2_000_000,
  bodyExcerptChars: 800,
  promptCount: 5,
  recommendationsTopDomains: 10,
  recommendationsTopBrands: 10,
  answerExcerptChars: 500,
} as const;

export const RETRY = {
  backoffsMs: [250, 1000, 4000],
} as const;

export const SCRAPE_USER_AGENT =
  process.env.SCRAPE_USER_AGENT ?? "Mozilla/5.0 (compatible; LLMVisibilityBot/1.0)";
