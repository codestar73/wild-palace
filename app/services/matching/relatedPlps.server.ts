import type { ParsedIntent } from "../types.server";
import { intentSimilarity } from "./similarity.server";

export interface RelatedPlpInput {
  slug: string;
  primaryKeyword: string;
  intentJson: string;
}

export function selectRelatedPlps(intent: ParsedIntent, plps: RelatedPlpInput[], limit = 6) {
  return plps
    .map((plp) => ({
      slug: plp.slug,
      primaryKeyword: plp.primaryKeyword,
      score: intentSimilarity(intent, JSON.parse(plp.intentJson) as ParsedIntent),
    }))
    .filter((plp) => plp.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ slug, primaryKeyword }) => ({ slug, primaryKeyword }));
}
