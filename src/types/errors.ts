export type AnalysisError =
  | { kind: "provider-unavailable"; provider: string }
  | { kind: "rate-limited"; retryAfterMs?: number }
  | { kind: "network-error"; message: string }
  | { kind: "scrape-failed"; url: string; message: string };
