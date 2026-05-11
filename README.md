# LLM Visibility Analysis Tool

A tool that analyzes how a website appears in ChatGPT and Gemini answers for buyer-journey prompts, plus where the LLMs source their information from (citations).

See [INSTRUCTIONS.md](./INSTRUCTIONS.md) for the original assignment spec.

## How it works

1. You paste a website URL.
2. The tool scrapes the homepage, infers the brand, and generates 5 buyer-journey prompts (awareness, consideration, decision, problem, solution).
3. Each prompt is fired in parallel against OpenAI (Responses API + `web_search` tool) and Gemini (`googleSearch` grounding) — answers and citations stream back to the browser via Server-Sent Events.
4. After all 10 calls land, an LLM-as-judge pass extracts brand mentions per cell. Visibility scores, market share, and citation domains are computed and rendered.
5. A final LLM call generates structured recommendations on where to pursue presence based on the citation patterns.

## Stack

- Next.js 16 (App Router) + TypeScript
- Vercel AI SDK (`ai`, `@ai-sdk/openai`, `@ai-sdk/google`) — `generateText` for the 10 grounded answer cells, `generateObject` with zod schemas for prompt generation, mention extraction, and recommendations
- Tailwind 4 + shadcn/ui (Base UI primitives) + recharts

## Setup

```bash
bun install
cp .env.example .env.local
# fill in OPENAI_API_KEY and GEMINI_API_KEY
bun run dev
```

Open <http://localhost:3000>.

## Scripts

| Script | What |
|---|---|
| `bun run dev` | Start Next.js dev server |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run lint` | ESLint |

## Manual end-to-end checklist

1. Hit `/`, paste `https://www.hubspot.com`, click Analyze.
2. Expect brand `HubSpot`, 5 prompts spanning all stages, none naming HubSpot.
3. Confirm and click Run analysis. Cells fill progressively.
4. Expect HubSpot mentioned in some cells, Salesforce/Pipedrive/Zoho in market share, g2.com/reddit.com/capterra.com prominent in citation domains.
5. Tabs: Summary (cards + charts), Per Prompt (5×2 grid), Citations & Brands (sortable tables), Recommendations (structured panel).
6. Try an obscure site → 0% visibility, gracefully rendered.
7. Try an invalid URL → inline error.

## Architecture notes

- **SSE events**: `meta` → `cell.start` × 10 → `cell.done`/`cell.error` × 10 → `mentions` → `aggregates` → `recommendations` → `done`. Defined in `src/lib/streaming/events.ts`.
- **Brand-mention detection**: a single `generateObject` call after all 10 cells complete, with the target brand and 10 answers passed in. The judge returns per-cell normalized mentions (canonical form + surface forms + confidence). Avoids substring false-positives ("Apple" the fruit vs the company).
- **Citation extraction**: AI SDK normalizes both providers' citations onto `result.sources`. One code path replaces hand-rolled OpenAI `url_citation` walking and Gemini `groundingChunks` reading. Gemini's `vertexaisearch.cloud.google.com` redirects are grouped under a synthetic "Google Search Result (redirected)" label — see `src/lib/analysis/citations.ts`.
- **Visibility math**: `visibility(provider) = cells_where_target_brand_appears / unique_brands_across_all_5_cells × 100` (per spec). Implemented in `src/lib/analysis/scoring.ts`.

## Known limitations

- **Production build (`next build`)**: Next.js 16.2.6's auto-generated `_global-error` / `_not-found` pages currently fail to prerender in this setup. Dev mode is unaffected. Local dev was the deliverable target — production hosting is out of scope.
- **Gemini citation redirects**: as noted above, Gemini's grounding URIs are search redirects, not the underlying source URLs. Following them would require dozens of HEAD requests per analysis.
- **No persistence**: each analysis is ephemeral. Refreshing `/analyze` re-runs from `sessionStorage` but doesn't share via URL. Adding a small KV cache + shareable IDs would be the obvious next step.
- **No retries on cell failure surfaced in UI**: a failed cell shows the error and is excluded from aggregation.
