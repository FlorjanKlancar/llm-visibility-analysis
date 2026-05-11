import { getDomain } from "tldts";
import type { CitationGroup } from "@/types/analysis";
import type { Citation, NormalizedCitation } from "@/types/llm";

const TRACKING_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "gclid",
  "fbclid",
  "mc_cid",
  "mc_eid",
];

const GEMINI_REDIRECT_HOST = "vertexaisearch.cloud.google.com";
const GEMINI_REDIRECT_LABEL = "Google Search Result (redirected)";

export function normalizeUrl(rawUrl: string): NormalizedCitation | null {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    for (const p of TRACKING_PARAMS) u.searchParams.delete(p);
    let host = u.hostname.toLowerCase();
    if (host.startsWith("www.")) host = host.slice(4);
    u.hostname = host;
    const fullUrl = u.toString();

    if (host === GEMINI_REDIRECT_HOST) {
      return { fullUrl, domain: GEMINI_REDIRECT_LABEL };
    }
    const domain = getDomain(host) ?? host;
    return { fullUrl, domain };
  } catch {
    return null;
  }
}

export function groupByDomain(citations: Citation[]): CitationGroup[] {
  const map = new Map<string, { count: number; urls: Set<string> }>();
  for (const c of citations) {
    const norm = normalizeUrl(c.url);
    if (!norm) continue;
    const entry = map.get(norm.domain) ?? { count: 0, urls: new Set() };
    entry.count += 1;
    entry.urls.add(norm.fullUrl);
    map.set(norm.domain, entry);
  }
  return Array.from(map.entries())
    .map(([domain, v]) => ({ domain, count: v.count, urls: Array.from(v.urls) }))
    .sort((a, b) => b.count - a.count);
}
