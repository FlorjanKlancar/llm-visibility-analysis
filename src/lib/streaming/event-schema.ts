import { z } from "zod";

const llmProvider = z.enum(["openai", "gemini"]);

const phaseName = z.enum([
  "cells_running",
  "extracting_mentions",
  "computing_aggregates",
  "generating_recommendations",
  "persisting",
]);

const citation = z.object({
  url: z.string(),
  title: z.string().optional(),
});

const generatedPrompt = z.object({
  id: z.string(),
  stage: z.string(),
  text: z.string(),
});

// Top-level discriminated union mirroring AnalysisEvent in events.ts.
// Nested payloads for `mentions` / `aggregates` / `recommendations` are accepted
// as opaque values — their consumers are defensive about shape, and a strict
// mirror here would be high-maintenance for little gain. The events that drive
// the reducer's indexed access (meta / cell.* / phase.* / done) are validated.
export const analysisEventSchema = z.discriminatedUnion("event", [
  z.object({
    event: z.literal("meta"),
    data: z.object({
      id: z.string(),
      url: z.string(),
      brand: z.string(),
      prompts: z.array(generatedPrompt),
      startedAt: z.string(),
    }),
  }),
  z.object({
    event: z.literal("phase.start"),
    data: z.object({ name: phaseName, at: z.number() }),
  }),
  z.object({
    event: z.literal("phase.end"),
    data: z.object({ name: phaseName, at: z.number(), durationMs: z.number() }),
  }),
  z.object({
    event: z.literal("heartbeat"),
    data: z.object({ at: z.number() }),
  }),
  z.object({
    event: z.literal("cell.start"),
    data: z.object({ promptId: z.string(), provider: llmProvider }),
  }),
  z.object({
    event: z.literal("cell.done"),
    data: z.object({
      promptId: z.string(),
      provider: llmProvider,
      answerText: z.string(),
      citations: z.array(citation),
      latencyMs: z.number(),
    }),
  }),
  z.object({
    event: z.literal("cell.error"),
    data: z.object({
      promptId: z.string(),
      provider: llmProvider,
      error: z.string(),
    }),
  }),
  z.object({ event: z.literal("mentions"), data: z.unknown() }),
  z.object({ event: z.literal("aggregates"), data: z.unknown() }),
  z.object({ event: z.literal("recommendations"), data: z.unknown() }),
  z.object({
    event: z.literal("analysis.error"),
    data: z.object({ message: z.string() }),
  }),
  z.object({
    event: z.literal("done"),
    data: z.object({ finishedAt: z.string(), durationMs: z.number() }),
  }),
]);
