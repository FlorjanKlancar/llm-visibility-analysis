"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Props = {
  url: string;
  disabled?: boolean;
};

export function DashboardActions({ url, disabled }: Props) {
  const router = useRouter();
  const [reanalyzing, setReanalyzing] = useState(false);

  async function onReanalyze() {
    if (reanalyzing) return;
    setReanalyzing(true);
    try {
      const res = await fetch("/api/prepare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const json = await res.json();
      if (!res.ok || "error" in json) {
        toast.error("error" in json ? json.error : "Failed to re-prepare");
        return;
      }
      sessionStorage.setItem("llmv:prepare", JSON.stringify(json));
      router.push("/analyze");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error");
    } finally {
      setReanalyzing(false);
    }
  }

  return (
    <Button size="sm" onClick={onReanalyze} disabled={reanalyzing || disabled}>
      {reanalyzing ? "Preparing…" : "Re-analyze"}
    </Button>
  );
}
