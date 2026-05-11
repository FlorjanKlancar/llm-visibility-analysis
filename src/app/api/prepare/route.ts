import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import logger from "@/lib/logger";
import { generatePrompts } from "@/lib/prompts/generate-prompts";
import { fallbackContextFromUrl, type ScrapedSite, ScrapeError, scrapeSite } from "@/lib/scrape";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ url: z.string().min(3).max(2048) });

export async function POST(req: NextRequest) {
  let parsed: { url: string };
  try {
    parsed = bodySchema.parse(await req.json());
  } catch (err) {
    logger.warn({ err }, "Invalid request body");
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
    logger.warn({ err, url: parsed.url }, "Scrape failed, using fallback context");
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
  } catch (err) {
    logger.error({ err }, "Prompt generation failed");
    return NextResponse.json(
      { error: "Failed to generate prompts. Try again in a moment.", code: "LLM_FAILED" },
      { status: 502 },
    );
  }
}
