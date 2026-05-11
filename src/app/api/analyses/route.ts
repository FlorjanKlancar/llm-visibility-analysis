import { NextResponse } from "next/server";
import { recentAnalyses } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const rows = recentAnalyses(10);
  return NextResponse.json({ analyses: rows });
}
