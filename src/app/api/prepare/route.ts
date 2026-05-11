import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generatePrompts } from "@/lib/prompts/generate-prompts";
import { ipFromRequest, rateLimit } from "@/lib/rate-limit";
import { fallbackContextFromUrl, type ScrapedSite, ScrapeError, scrapeSite } from "@/lib/scrape";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ url: z.string().min(3).max(2048) });

const HOUR_MS = 60 * 60 * 1000;

export async function POST(req: NextRequest) {
  const ip = ipFromRequest(req);
  const limit = rateLimit(`prepare:${ip}`, 10, HOUR_MS);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many requests. Try again later.", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    );
  }

  let parsed: { url: string };
  try {
    parsed = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json(
      { error: "Invalid request body", code: "BAD_REQUEST" },
      { status: 400 },
    );
  }

  let site: ScrapedSite;
  let scrapeFailed = false;
  try {
    site = await scrapeSite(parsed.url);
  } catch (err) {
    if (err instanceof ScrapeError && err.code === "INVALID_URL") {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
    }
    site = fallbackContextFromUrl(parsed.url);
    scrapeFailed = true;
  }

  try {
    const result = await generatePrompts(site);
    return NextResponse.json({
      url: site.url,
      brandGuess: result.brandGuess,
      brandConfidence: scrapeFailed ? "low" : result.brandConfidence,
      siteSummary: result.siteSummary,
      prompts: result.prompts,
      scrapeFailed,
    });
  } catch (_err) {
    return NextResponse.json(
      { error: "Failed to generate prompts. Try again in a moment.", code: "LLM_FAILED" },
      { status: 502 },
    );
  }
}
