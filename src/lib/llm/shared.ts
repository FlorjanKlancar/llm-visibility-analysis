import "server-only";
import { RETRY, TIMEOUTS } from "../config";
import logger from "../logger";

export class LlmTimeoutError extends Error {
  constructor() {
    super("LLM call timed out");
    this.name = "LlmTimeoutError";
  }
}

export async function withTimeout<T>(p: Promise<T>, ms = TIMEOUTS.llmCellMs): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new LlmTimeoutError()), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

function isRateLimit(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /429|rate.?limit|quota/i.test(msg);
}

export async function withRateLimitRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i <= RETRY.backoffsMs.length; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i === RETRY.backoffsMs.length || !isRateLimit(err)) throw err;
      logger.warn({ attempt: i + 1, backoffMs: RETRY.backoffsMs[i] }, "Rate limit hit, retrying");
      await new Promise((r) => setTimeout(r, RETRY.backoffsMs[i]));
    }
  }
  throw lastErr;
}
