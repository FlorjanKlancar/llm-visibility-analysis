import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";
import type { Citation, LlmAnswer } from "@/types/llm";
import { MODELS } from "../config";
import { getEnv } from "../env";
import { withRateLimitRetry, withTimeout } from "./shared";

let _openai: ReturnType<typeof createOpenAI> | null = null;
let _google: ReturnType<typeof createGoogleGenerativeAI> | null = null;

function getOpenAi() {
  if (_openai) return _openai;
  const env = getEnv();
  _openai = createOpenAI({ apiKey: env.OPENAI_API_KEY });
  return _openai;
}

function getGoogle() {
  if (_google) return _google;
  const env = getEnv();
  _google = createGoogleGenerativeAI({ apiKey: env.GEMINI_API_KEY });
  return _google;
}

function extractCitations(sources: unknown): Citation[] {
  if (!Array.isArray(sources)) return [];
  const out: Citation[] = [];
  for (const s of sources) {
    if (!s || typeof s !== "object") continue;
    const rec = s as Record<string, unknown>;
    if (rec.sourceType !== "url") continue;
    const url = typeof rec.url === "string" ? rec.url : null;
    if (!url) continue;
    try {
      const u = new URL(url);
      if (u.protocol !== "http:" && u.protocol !== "https:") continue;
    } catch {
      continue;
    }
    const title = typeof rec.title === "string" ? rec.title : undefined;
    out.push({ url, title });
  }
  return out;
}

export async function askOpenAI(prompt: string, signal?: AbortSignal): Promise<LlmAnswer> {
  const openai = getOpenAi();
  const startedAt = Date.now();
  const result = await withTimeout(
    withRateLimitRetry(() =>
      generateText({
        model: openai.responses(MODELS.openaiMain),
        prompt,
        tools: { web_search: openai.tools.webSearch({}) },
        toolChoice: "auto",
        abortSignal: signal,
      }),
    ),
  );
  return {
    text: result.text,
    citations: extractCitations(result.sources),
    latencyMs: Date.now() - startedAt,
  };
}

export async function askGemini(prompt: string, signal?: AbortSignal): Promise<LlmAnswer> {
  const google = getGoogle();
  const startedAt = Date.now();
  const result = await withTimeout(
    withRateLimitRetry(() =>
      generateText({
        model: google(MODELS.gemini),
        prompt,
        tools: { google_search: google.tools.googleSearch({}) },
        toolChoice: "auto",
        abortSignal: signal,
      }),
    ),
  );
  return {
    text: result.text,
    citations: extractCitations(result.sources),
    latencyMs: Date.now() - startedAt,
  };
}
