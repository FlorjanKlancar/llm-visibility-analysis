import { type NextRequest, NextResponse } from "next/server";
import { cancelJob } from "@/lib/jobs/runner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ok = cancelJob(id);
  return NextResponse.json({ cancelled: ok }, { status: ok ? 200 : 404 });
}
