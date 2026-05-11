import { formatDistanceToNowStrict } from "date-fns";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { UrlInputForm } from "@/components/url-input-form";
import { recentAnalyses } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ url?: string }>;
}) {
  const recent = recentAnalyses(10);
  const { url: initialUrl = "" } = await searchParams;

  return (
    <main className="relative flex flex-1 flex-col">
      <div
        aria-hidden
        className="pointer-events-none absolute right-0 top-0 h-[80vh] w-[60%]"
        style={{
          background: "radial-gradient(ellipse at 80% 20%, rgba(184,84,60,0.07), transparent 60%)",
        }}
      />

      <SiteHeader />

      <section className="relative z-10 flex flex-col items-center justify-center px-6 pt-16 pb-12">
        <h1
          className="m-0 max-w-[720px] text-center font-semibold text-foreground"
          style={{
            fontSize: "clamp(40px, 5.5vw, 56px)",
            lineHeight: 1.02,
            letterSpacing: "-0.035em",
          }}
        >
          How visible is your brand
          <br />
          <span className="text-lva-accent">to AI search?</span>
        </h1>

        <p className="mt-3.5 mb-10 max-w-[520px] text-center text-[16px] leading-normal text-muted-foreground">
          We analyze how ChatGPT and Gemini surface your site for buyer-intent prompts, and show you
          where they are getting their answers.
        </p>

        <UrlInputForm initialUrl={initialUrl} />
      </section>

      {recent.length > 0 && (
        <section className="relative z-10 mx-auto mt-4 mb-16 flex w-full max-w-3xl flex-col gap-3 px-6">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-subtle">
            Recent analyses
          </h2>
          <ul className="flex flex-col divide-y rounded-[14px] border border-border bg-background">
            {recent.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/analyze/${r.id}`}
                  className="flex items-center justify-between gap-3 p-3 transition-colors hover:bg-secondary"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-medium text-[14px] text-foreground">
                      {r.brand}
                    </span>
                    <span className="truncate font-mono text-[11.5px] text-muted-foreground">
                      {r.url}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 font-mono text-[11.5px] tabular-nums">
                    {r.overall_visibility !== null ? (
                      <span className="font-medium text-foreground">
                        {r.overall_visibility.toFixed(1)}%
                      </span>
                    ) : r.finished_at === null ? (
                      <span className="flex items-center gap-1.5 text-warning">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-warning anim-pulse"
                          aria-hidden
                        />
                        Running
                      </span>
                    ) : r.analysis_error ? (
                      <span className="text-muted-foreground">Cancelled</span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                    <span className="text-muted-foreground">
                      {formatDistanceToNowStrict(r.started_at, {
                        addSuffix: true,
                      })}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
