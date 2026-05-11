import { notFound } from "next/navigation";
import { AnalysisRunner } from "@/components/analysis-runner";
import { getAnalysis } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AnalyzeByIdPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = getAnalysis(id);
  if (!found) notFound();

  const { row, result } = found;

  return (
    <main className="flex flex-1 flex-col">
      <AnalysisRunner
        key={`${row.id}:${row.finished_at ?? "running"}`}
        id={row.id}
        initialResult={result}
        finishedAt={row.finished_at}
      />
    </main>
  );
}
