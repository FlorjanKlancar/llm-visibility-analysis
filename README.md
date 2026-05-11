# LLM Visibility Analysis Tool

A tool that analyzes how a website appears in ChatGPT and Gemini answers for buyer-journey prompts, plus where the LLMs source their information from (citations).

## What it does

1. You paste a website URL.
2. The tool scrapes the homepage, infers the brand, and generates 5 buyer-journey prompts (awareness, consideration, decision, problem, solution).
3. Each prompt is fired in parallel against OpenAI (Responses API + `web_search` tool) and Gemini (`googleSearch` grounding) — answers and citations stream back to the browser via Server-Sent Events.
4. After all 10 calls land, an LLM-as-judge pass extracts brand mentions per cell. Visibility scores, market share, and citation domains are computed and rendered.
5. A final LLM call generates structured recommendations on where to pursue presence based on the citation patterns.

## Prerequisites

- [Bun](https://bun.sh) ≥ 1.1 (`curl -fsSL https://bun.sh/install | bash`)
- An [OpenAI API key](https://platform.openai.com/api-keys) with access to `gpt-4.1`
- A [Google AI Studio API key](https://aistudio.google.com/app/apikey) for Gemini

## Setup

```bash
bun install
cp .env.example .env.local
# open .env.local and fill in OPENAI_API_KEY and GEMINI_API_KEY
bun run dev
```

Open <http://localhost:3000>.

The app is ready when you see the URL input on the homepage. No database or external services needed beyond the two API keys.

## Environment variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `OPENAI_API_KEY` | Yes | — | OpenAI secret key |
| `GEMINI_API_KEY` | Yes | — | Google AI Studio key |
| `OPENAI_MODEL_MAIN` | No | `gpt-4.1` | Model used for the 5 answer cells |
| `OPENAI_MODEL_JUDGE` | No | `gpt-4.1-mini` | Model used for mention extraction |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model for the 5 answer cells |
| `SCRAPE_USER_AGENT` | No | See `.env.example` | UA string for homepage scraping |

See `.env.example` for a ready-to-copy template.

## Scripts

| Script | What it does |
|---|---|
| `bun run dev` | Start Next.js dev server on port 3000 |
| `bun run build` | Production build (see known limitations below) |
| `bun run typecheck` | `tsc --noEmit` — type-check without emitting |
| `bun run lint` | Biome linter |
| `bun run format` | Biome formatter (auto-fixes files in place) |

## Project structure

```
src/
├── app/
│   ├── page.tsx                   # Home — URL input form
│   ├── analyze/[id]/page.tsx      # Results dashboard
│   └── api/
│       ├── prepare/route.ts       # Scrape + generate prompts
│       ├── analyses/[id]/stream/  # SSE stream for a running analysis
│       └── analyses/[id]/cancel/  # Cancel a running job
├── components/
│   ├── dashboard/                 # All result-display components
│   └── ui/                        # shadcn/ui primitives
└── lib/
    ├── analysis/
    │   ├── orchestrate.ts         # Runs the 10 LLM calls in parallel
    │   ├── citations.ts           # Normalizes OpenAI + Gemini citations
    │   └── scoring.ts             # Visibility math
    ├── prompts/                   # All LLM prompt templates
    ├── streaming/                 # SSE event schema + emitter helpers
    ├── jobs/                      # In-memory job queue + event bus
    ├── env.ts                     # Validated env vars (throws on bad config)
    └── config.ts                  # Default model names + tunable constants
```

The analysis flow: `POST /api/prepare` → `POST /api/analyses` → client opens SSE on `/api/analyses/[id]/stream` → `lib/analysis/orchestrate.ts` drives everything and emits typed events.

## Manual end-to-end checklist

1. Hit `/`, paste `https://www.hubspot.com`, click **Analyze**.
2. Expect brand `HubSpot`, 5 prompts spanning all buyer stages, none naming HubSpot directly.
3. Confirm and click **Run analysis**. Cells fill progressively.
4. Expect HubSpot mentioned in some cells, Salesforce/Pipedrive/Zoho in market share, `g2.com`/`reddit.com`/`capterra.com` prominent in citation domains.
5. Check all tabs: Summary (cards + charts), Per Prompt (5×2 grid), Citations & Brands (sortable tables), Recommendations (structured panel).
6. Try an obscure site → 0% visibility, gracefully rendered.
7. Try an invalid URL → inline error message.

## Architecture notes

- **SSE event sequence**: `meta` → `cell.start` ×10 → `cell.done`/`cell.error` ×10 → `mentions` → `aggregates` → `recommendations` → `done`. Defined in `src/lib/streaming/events.ts`.
- **Brand-mention detection**: a single `generateText` call (with `Output.object` for structured output) after all 10 cells complete, with the target brand and all 10 answers passed in. Returns per-cell normalized mentions (canonical form + surface forms + confidence). Avoids substring false-positives ("Apple" the fruit vs the company).
- **Citation extraction**: Vercel AI SDK normalizes both providers' citations onto `result.sources`. Gemini's `vertexaisearch.cloud.google.com` redirect URIs are grouped under a synthetic "Google Search Result (redirected)" label — see `src/lib/analysis/citations.ts`.
- **Visibility math**: `visibility(provider) = cells_where_target_brand_appears / unique_brands_across_all_5_cells × 100` (per spec). Implemented in `src/lib/analysis/scoring.ts`.
- **In-memory job store**: analyses live in `src/lib/jobs/` as in-memory state. A server restart clears them. The client reconnects from `sessionStorage` on page reload, but if the server restarted mid-analysis it will 404 and show an error.

## Known limitations

- **Production build (`next build`)**: Next.js 16's auto-generated `_global-error` / `_not-found` pages currently fail to prerender in this setup. Dev mode (`bun run dev`) is unaffected — local dev was the deliverable target.
- **Gemini citation redirects**: Gemini's grounding URIs are search redirects, not the actual source URLs. Resolving them would require extra HEAD requests per analysis.
- **No persistence**: each analysis is ephemeral. A small KV cache + shareable URL IDs would be the natural next step.
- **No cell-level retries in UI**: a failed cell shows the error message and is excluded from aggregation, but there's no retry button.
