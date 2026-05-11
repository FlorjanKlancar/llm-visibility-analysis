import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enqueueJob } from "@/lib/jobs/runner";
import { ipFromRequest, rateLimit } from "@/lib/rate-limit";
import { generatedPromptSchema } from "@/types/prompts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HOUR_MS = 60 * 60 * 1000;

const bodySchema = z.object({
  url: z.string().min(3).max(2048),
  brand: z.string().min(1).max(200),
  siteSummary: z.string().max(2000).default(""),
  prompts: z.array(generatedPromptSchema).length(5),
});

export async function POST(req: NextRequest) {
  const ip = ipFromRequest(req);
  const limit = rateLimit(`analyze:${ip}`, 3, HOUR_MS);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many analyses from this IP. Try again later.", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    );
  }

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch (_err) {
    return NextResponse.json(
      { error: "Invalid request body", code: "BAD_REQUEST" },
      { status: 400 },
    );
  }

  const { id } = enqueueJob(body);
  return NextResponse.json({ id }, { status: 202 });
}
