import "server-only";
import * as cheerio from "cheerio";
import logger from "@/lib/logger";
import { LIMITS, SCRAPE_USER_AGENT, TIMEOUTS } from "./config";

export type ScrapedSite = {
  url: string;
  title: string;
  ogSiteName?: string;
  metaDescription?: string;
  h1?: string;
  bodyExcerpt: string;
};

export class ScrapeError extends Error {
  constructor(
    message: string,
    public code: "INVALID_URL" | "FETCH_FAILED" | "NON_HTML" | "TOO_LARGE",
  ) {
    super(message);
    this.name = "ScrapeError";
  }
}

export function canonicalizeUrl(input: string): string {
  const trimmed = input.trim();
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(withScheme);
    return u.toString();
  } catch {
    throw new ScrapeError("Invalid URL", "INVALID_URL");
  }
}

export async function scrapeSite(rawUrl: string): Promise<ScrapedSite> {
  const url = canonicalizeUrl(rawUrl);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUTS.scrapeMs);

  let res: Response;
  try {
    res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "User-Agent": SCRAPE_USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
      },
    });
  } catch (err) {
    clearTimeout(timer);
    logger.warn({ err, url }, "Scrape fetch failed");
    throw new ScrapeError("Failed to fetch site", "FETCH_FAILED");
  }
  clearTimeout(timer);

  if (!res.ok) {
    throw new ScrapeError(`Site returned status ${res.status}`, "FETCH_FAILED");
  }

  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("html")) {
    throw new ScrapeError("Response is not HTML", "NON_HTML");
  }

  const reader = res.body?.getReader();
  if (!reader) throw new ScrapeError("No response body", "FETCH_FAILED");
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > LIMITS.scrapeMaxBytes) {
        await reader.cancel();
        throw new ScrapeError("Response exceeds size limit", "TOO_LARGE");
      }
      chunks.push(value);
    }
  }
  const html = new TextDecoder().decode(Buffer.concat(chunks.map((c) => Buffer.from(c))));

  const $ = cheerio.load(html);
  const title = $("title").first().text().trim();
  const ogSiteName = $('meta[property="og:site_name"]').attr("content")?.trim();
  const metaDescription = $('meta[name="description"]').attr("content")?.trim();
  const h1 = $("h1").first().text().trim();
  $("script, style, noscript, template").remove();
  const bodyText = $("body").text().replace(/\s+/g, " ").trim();
  const bodyExcerpt = bodyText.slice(0, LIMITS.bodyExcerptChars);

  return {
    url,
    title,
    ogSiteName: ogSiteName || undefined,
    metaDescription: metaDescription || undefined,
    h1: h1 || undefined,
    bodyExcerpt,
  };
}

export function fallbackContextFromUrl(rawUrl: string): ScrapedSite {
  const url = canonicalizeUrl(rawUrl);
  const host = new URL(url).hostname.replace(/^www\./, "");
  return {
    url,
    title: host,
    bodyExcerpt: `(Site content unavailable. Domain: ${host}.)`,
  };
}
