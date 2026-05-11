import { z } from "zod";

export const journeyStages = [
  "awareness",
  "consideration",
  "decision",
  "problem",
  "solution",
] as const;

export type JourneyStage = (typeof journeyStages)[number];

export const generatedPromptSchema = z.object({
  id: z.string(),
  stage: z.enum(journeyStages),
  text: z.string(),
});

export type GeneratedPrompt = z.infer<typeof generatedPromptSchema>;

export const promptGenerationSchema = z.object({
  siteSummary: z.string(),
  brandGuess: z.string(),
  brandConfidence: z.enum(["high", "medium", "low"]),
  prompts: z
    .array(
      z.object({
        stage: z.enum(journeyStages),
        text: z.string(),
      }),
    )
    .length(5),
});

export type PromptGenerationResult = z.infer<typeof promptGenerationSchema>;
