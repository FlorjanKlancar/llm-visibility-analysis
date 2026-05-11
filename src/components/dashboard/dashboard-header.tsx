import { formatDistanceToNow } from "date-fns";
import { Globe } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { BackButton } from "./back-button";
import { DashboardActions } from "./dashboard-actions";

type DashStatus = "running" | "finished" | "error";

type Props = {
  url: string;
  status: DashStatus;
  startedAtMs: number;
  finishedAtMs: number | null;
  elapsedMs: number;
};

function deriveDomain(url: string): string {
  try {
    const u = new URL(url.startsWith("http") ? url : `https://${url}`);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function DashboardHeader({ url, status, finishedAtMs, elapsedMs }: Props) {
  const domain = deriveDomain(url);
  const seconds = (elapsedMs / 1000).toFixed(1);

  return (
    <SiteHeader
      actions={
        <>
          {status === "running" && (
            <div className="font-mono text-[12px] tabular-nums text-muted-foreground">
              {seconds}s elapsed
            </div>
          )}
          <BackButton />
          <DashboardActions url={url} disabled={status === "running"} />
        </>
      }
    >
      <div className="flex items-center gap-2 font-mono text-[13px] text-muted-foreground">
        <Globe size={12} strokeWidth={2} />
        <span className="text-foreground">{domain}</span>
        {status === "running" ? (
          <span className="ml-1 inline-flex items-center gap-1.5 rounded-[6px] bg-accent px-2 py-[1px] text-[11px] font-medium text-accent-foreground">
            <span className="anim-pulse inline-block h-1.5 w-1.5 rounded-full bg-accent-foreground" />
            analyzing now
          </span>
        ) : status === "error" ? (
          <span className="ml-1 rounded-[6px] bg-secondary px-1.5 py-[1px] text-[11px] text-warning">
            errored
          </span>
        ) : (
          <span className="ml-1 rounded-[6px] bg-secondary px-1.5 py-[1px] text-[11px] text-muted-foreground">
            {finishedAtMs
              ? `analyzed ${formatDistanceToNow(finishedAtMs, { addSuffix: true })}`
              : "analyzed"}
          </span>
        )}
      </div>
    </SiteHeader>
  );
}
