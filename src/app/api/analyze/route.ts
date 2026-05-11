import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enqueueJob } from "@/lib/jobs/runner";
import logger from "@/lib/logger";
import { generatedPromptSchema } from "@/types/prompts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  url: z.string().min(3).max(2048),
  brand: z.string().min(1).max(200),
  siteSummary: z.string().max(2000).default(""),
  prompts: z.array(generatedPromptSchema).length(5),
});

export async function POST(req: NextRequest) {
  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch (err) {
    logger.warn({ err }, "Invalid request body");
    return NextResponse.json(
      { error: "Invalid request body", code: "BAD_REQUEST" },
      { status: 400 },
    );
  }

  const { id } = enqueueJob(body);
  return NextResponse.json({ id }, { status: 202 });
}
