"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PrepareConfirmPanel, type PreparedAnalysis } from "@/components/prepare-confirm-panel";
import { SiteHeader } from "@/components/site-header";
import { Button, buttonVariants } from "@/components/ui/button";
import type { GeneratedPrompt } from "@/types/prompts";

export default function AnalyzePage() {
  const router = useRouter();
  const [prepared, setPrepared] = useState<PreparedAnalysis | null>(null);
  const [brand, setBrand] = useState("");
  const [prompts, setPrompts] = useState<GeneratedPrompt[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const raw = sessionStorage.getItem("llmv:prepare");
    if (!raw) {
      router.replace("/");
      return;
    }
    let parsed: PreparedAnalysis | null = null;
    try {
      parsed = JSON.parse(raw) as PreparedAnalysis;
    } catch {
      router.replace("/");
      return;
    }
    queueMicrotask(() => {
      if (!parsed) return;
      setPrepared(parsed);
      setBrand(parsed.brandGuess);
      setPrompts(parsed.prompts);
    });
  }, [router]);

  if (!prepared) {
    return (
      <main className="flex flex-1 items-center justify-center text-[13px] text-muted-foreground">
        Loading…
      </main>
    );
  }

  const brandTrimmed = brand.trim();
  const canRun =
    !submitting &&
    brandTrimmed.length >= 2 &&
    brandTrimmed.length <= 60 &&
    prompts.every((p) => p.text.trim().length > 0);

  async function startRun() {
    if (!prepared || submitting) return;
    if (!canRun) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: prepared.url,
          brand: brand.trim(),
          siteSummary: prepared.siteSummary,
          prompts,
        }),
      });
      const json = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !json.id) {
        toast.error(json.error ?? "Failed to enqueue analysis");
        setSubmitting(false);
        return;
      }
      sessionStorage.removeItem("llmv:prepare");
      router.push(`/analyze/${json.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error");
      setSubmitting(false);
    }
  }

  return (
    <main className="flex flex-1 flex-col">
      <SiteHeader
        actions={
          <>
            <Link href="/" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <ArrowLeft size={14} strokeWidth={2} aria-hidden />
              Back to home
            </Link>
            <Button size="sm" onClick={startRun} disabled={!canRun}>
              {submitting ? "Running…" : "Run analysis"}
              {!submitting && <ArrowRight size={14} strokeWidth={2} />}
            </Button>
          </>
        }
      />

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-7 py-10">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-subtle">
            Confirm prompts
          </span>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            <span className="font-mono text-muted-foreground">{prepared.url}</span>
          </h1>
        </div>
        <PrepareConfirmPanel
          prepared={prepared}
          brand={brand}
          setBrand={setBrand}
          prompts={prompts}
          setPrompts={setPrompts}
        />
      </div>
    </main>
  );
}
