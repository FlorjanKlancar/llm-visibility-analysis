"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { validateUrl } from "@/lib/validation";

type PrepareResponse = {
  url: string;
  brandGuess: string;
  brandConfidence: "high" | "medium" | "low";
  siteSummary: string;
  prompts: { id: string; stage: string; text: string }[];
  scrapeFailed?: boolean;
};

const EXAMPLES = ["linear.app", "notion.so", "vercel.com", "stripe.com"];

function stripProtocol(value: string): string {
  return value.replace(/^\s*https?:\/\/+/i, "").replace(/^\s+/, "");
}

export function UrlInputForm({ initialUrl = "" }: { initialUrl?: string }) {
  const router = useRouter();
  const [url, setUrl] = useState(stripProtocol(initialUrl));
  const [loading, setLoading] = useState(false);

  const trimmed = url.trim();
  const urlError = trimmed.length > 0 ? validateUrl(trimmed) : null;
  const valid = trimmed.length > 0 && !urlError;
  const showError = !!urlError;

  async function submit(value: string) {
    const cleaned = stripProtocol(value).trim();
    if (!cleaned) return;
    const err = validateUrl(cleaned);
    if (err) {
      toast.error(err);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/prepare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: cleaned }),
      });
      const json: PrepareResponse | { error: string } = await res.json();
      if (!res.ok || "error" in json) {
        const msg = "error" in json ? json.error : "Request failed";
        toast.error(msg);
        return;
      }
      try {
        sessionStorage.setItem("llmv:prepare", JSON.stringify(json));
        router.push("/analyze");
      } catch {
        toast.error("Could not save session data. Try a different browser.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-4 w-full">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(url);
        }}
        className="flex w-full max-w-[540px] items-center gap-2 rounded-[18px] border border-border-strong bg-background p-1.5"
        style={{ boxShadow: "var(--input-shadow)" }}
      >
        <span className="pl-3 font-mono text-[13px] text-subtle select-none">https://</span>
        <label htmlFor="llmv-url-input" className="sr-only">
          Website URL to analyze
        </label>
        <input
          id="llmv-url-input"
          type="text"
          value={url}
          onChange={(e) => setUrl(stripProtocol(e.target.value))}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData("text");
            if (/^\s*https?:\/\//i.test(pasted)) {
              e.preventDefault();
              setUrl(stripProtocol(pasted));
            }
          }}
          placeholder="yourbrand.com"
          disabled={loading}
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={showError || undefined}
          className="flex-1 bg-transparent border-0 outline-none px-1.5 py-2.5 font-mono text-[15px] text-foreground placeholder:text-subtle disabled:opacity-60"
        />
        <Button type="submit" disabled={loading || !valid} className="px-4">
          {loading ? "Analyzing…" : "Analyze"}
          {!loading && <ArrowRight size={14} strokeWidth={2} />}
        </Button>
      </form>

      {showError && urlError && (
        <p className="-mt-2 text-[12px] text-accent-foreground" role="alert">
          {urlError}
        </p>
      )}

      <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
        <span>Try:</span>
        {EXAMPLES.map((ex) => (
          <Button
            key={ex}
            type="button"
            variant="outline"
            size="xs"
            disabled={loading}
            onClick={() => setUrl(ex)}
            className="rounded-full font-mono"
          >
            {ex}
          </Button>
        ))}
      </div>
    </div>
  );
}
