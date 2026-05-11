import type {
  AggregatesPayload,
  CellMentions,
  MarketShareEntry,
  MentionsExtraction,
} from "@/types/analysis";
import type { LlmProvider } from "@/types/llm";

export function canonicalKey(brand: string): string {
  return brand.trim().replace(/\s+/g, " ").toLowerCase();
}

function pickDisplayForm(forms: string[]): string {
  const counts = new Map<string, number>();
  for (const f of forms) counts.set(f, (counts.get(f) ?? 0) + 1);
  let best = forms[0] ?? "";
  let bestCount = -1;
  for (const [f, c] of counts) {
    if (c > bestCount) {
      best = f;
      bestCount = c;
    }
  }
  return best;
}

export function mergeCanonicalForms(mentions: MentionsExtraction): MentionsExtraction {
  const keyToDisplay = new Map<string, string[]>();
  for (const cell of mentions.perCell) {
    for (const m of cell.mentions) {
      const k = canonicalKey(m.canonicalBrand);
      const arr = keyToDisplay.get(k) ?? [];
      arr.push(m.canonicalBrand);
      keyToDisplay.set(k, arr);
    }
  }
  const displayForKey = new Map<string, string>();
  for (const [k, forms] of keyToDisplay) displayForKey.set(k, pickDisplayForm(forms));

  const perCell = mentions.perCell.map((cell) => ({
    ...cell,
    mentions: cell.mentions.map((m) => ({
      ...m,
      canonicalBrand: displayForKey.get(canonicalKey(m.canonicalBrand)) ?? m.canonicalBrand,
    })),
  }));

  const seen = new Set<string>();
  const canonicalBrands: string[] = [];
  for (const cell of perCell) {
    for (const m of cell.mentions) {
      const k = canonicalKey(m.canonicalBrand);
      if (!seen.has(k)) {
        seen.add(k);
        canonicalBrands.push(m.canonicalBrand);
      }
    }
  }
  return { perCell, canonicalBrands };
}

function uniqueBrandsInProvider(perCell: CellMentions[], provider: LlmProvider): Set<string> {
  const out = new Set<string>();
  for (const cell of perCell) {
    if (cell.provider !== provider) continue;
    for (const m of cell.mentions) out.add(canonicalKey(m.canonicalBrand));
  }
  return out;
}

function cellsBrandAppears(
  perCell: CellMentions[],
  provider: LlmProvider,
  brandKey: string,
): number {
  let count = 0;
  for (const cell of perCell) {
    if (cell.provider !== provider) continue;
    if (cell.mentions.some((m) => canonicalKey(m.canonicalBrand) === brandKey)) count += 1;
  }
  return count;
}

function providerHasAnyData(perCell: CellMentions[], provider: LlmProvider): boolean {
  return perCell.some((c) => c.provider === provider);
}

export function computeVisibility(
  perCell: CellMentions[],
  targetBrand: string,
): { openai: number | null; gemini: number | null; overall: number | null } {
  const targetKey = canonicalKey(targetBrand);

  function forProvider(provider: LlmProvider): number | null {
    if (!providerHasAnyData(perCell, provider)) return null;
    const unique = uniqueBrandsInProvider(perCell, provider);
    if (unique.size === 0) return 0;
    const numerator = cellsBrandAppears(perCell, provider, targetKey);
    return (numerator / unique.size) * 100;
  }

  const openai = forProvider("openai");
  const gemini = forProvider("gemini");
  const present = [openai, gemini].filter((v): v is number => v !== null);
  const overall = present.length === 0 ? null : present.reduce((a, b) => a + b, 0) / present.length;
  return { openai, gemini, overall };
}

function marketShareForProvider(
  perCell: CellMentions[],
  provider: LlmProvider | "combined",
): MarketShareEntry[] {
  const counts = new Map<string, { display: string; count: number }>();
  for (const cell of perCell) {
    if (provider !== "combined" && cell.provider !== provider) continue;
    const seen = new Set<string>();
    for (const m of cell.mentions) {
      const k = canonicalKey(m.canonicalBrand);
      if (seen.has(k)) continue;
      seen.add(k);
      const entry = counts.get(k) ?? { display: m.canonicalBrand, count: 0 };
      entry.count += 1;
      counts.set(k, entry);
    }
  }
  const total = Array.from(counts.values()).reduce((a, b) => a + b.count, 0);
  return Array.from(counts.values())
    .map((v) => ({
      brand: v.display,
      count: v.count,
      percent: total === 0 ? 0 : (v.count / total) * 100,
    }))
    .sort((a, b) => b.count - a.count);
}

export function computeAggregates(
  mentions: MentionsExtraction,
  citationDomains: AggregatesPayload["citationDomains"],
  targetBrand: string,
): AggregatesPayload {
  return {
    visibility: computeVisibility(mentions.perCell, targetBrand),
    marketShare: {
      openai: marketShareForProvider(mentions.perCell, "openai"),
      gemini: marketShareForProvider(mentions.perCell, "gemini"),
      combined: marketShareForProvider(mentions.perCell, "combined"),
    },
    citationDomains,
  };
}
