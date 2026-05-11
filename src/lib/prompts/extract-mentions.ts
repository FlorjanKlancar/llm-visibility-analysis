import "server-only";
import { openai } from "@ai-sdk/openai";
import { generateText, Output } from "ai";
import { z } from "zod";
import type { CellMentions, MentionsExtraction } from "@/types/analysis";
import type { LlmProvider } from "@/types/llm";
import { MODELS } from "../config";
import { getEnv } from "../env";

const SYSTEM = `You are a strict named-entity normalizer. For each provided answer, list every distinct COMPANY or PRODUCT BRAND mentioned as a real solution or competitor in the answer's domain. Rules:
- Exclude generic nouns and category words (e.g., "CRM software", "email tools").
- Exclude the user's own brand referenced only as a category (but DO include it if cited as a product).
- Normalize variants ("HubSpot CRM", "HubSpot's platform") to a single canonical brand name.
- Confidence: your subjective certainty 0..1.
- If no brands appear in an answer, return an empty mentions array for that cell.
Output strictly matches the schema.`;

const inputCellSchema = z.object({
  promptId: z.string(),
  provider: z.enum(["openai", "gemini"] as const),
  answerText: z.string(),
});

const outputSchema = z.object({
  perCell: z.array(
    z.object({
      promptId: z.string(),
      provider: z.enum(["openai", "gemini"] as const),
      mentions: z.array(
        z.object({
          canonicalBrand: z.string(),
          surfaceForms: z.array(z.string()),
          confidence: z.number().min(0).max(1),
        }),
      ),
    }),
  ),
  canonicalBrands: z.array(z.string()),
});

type CellInput = { promptId: string; provider: LlmProvider; answerText: string };

export async function extractMentions(
  targetBrand: string,
  cells: CellInput[],
): Promise<MentionsExtraction> {
  getEnv();
  if (cells.length === 0) return { perCell: [], canonicalBrands: [] };

  const validCells = cells.map((c) => inputCellSchema.parse(c));
  const userPrompt = [
    `Target brand (the website's own brand): ${targetBrand}`,
    "",
    "Answers to analyze:",
    ...validCells.map(
      (c, i) =>
        `--- Cell ${i + 1} (promptId=${c.promptId}, provider=${c.provider}) ---\n${c.answerText}`,
    ),
  ].join("\n");

  const result = await generateText({
    model: openai(MODELS.openaiJudge),
    output: Output.object({ schema: outputSchema }),
    system: SYSTEM,
    prompt: userPrompt,
    temperature: 0,
  });

  const perCell: CellMentions[] = result.output.perCell;
  return { perCell, canonicalBrands: result.output.canonicalBrands };
}
