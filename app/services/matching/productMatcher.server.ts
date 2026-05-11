import type { CatalogProduct, ParsedIntent, ProductMatch } from "../types.server";

const MINIMUM_PRODUCTS_TO_PUBLISH = 6;
const KIDS_NEGATIVE_TERMS = ["dark", "moody", "black", "gothic", "dramatic"];

export { MINIMUM_PRODUCTS_TO_PUBLISH };

export function matchProducts(intent: ParsedIntent, products: CatalogProduct[]): ProductMatch[] {
  return products
    .map((product) => scoreProduct(intent, product))
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score);
}

export function isPublishableMatch(matches: ProductMatch[]): boolean {
  return matches.length >= MINIMUM_PRODUCTS_TO_PUBLISH;
}

function scoreProduct(intent: ParsedIntent, product: CatalogProduct): ProductMatch {
  const haystack = [
    product.title,
    product.description,
    product.handle,
    ...product.tags,
    ...product.collections,
  ]
    .join(" ")
    .toLowerCase();

  let score = 0;
  const reasons: string[] = [];

  score += scorePhrase(intent.style, haystack, 4, reasons, "style");
  score += scorePhrase(intent.room, haystack, 4, reasons, "room");
  score += scorePhrase(intent.color, haystack, 3, reasons, "color");
  score += scorePhrase(intent.attribute, haystack, 3, reasons, "attribute");
  score += scorePhrase(intent.useCase, haystack, 2, reasons, "use case");

  if (intent.room === "kids room" && KIDS_NEGATIVE_TERMS.some((term) => haystack.includes(term))) {
    score -= 5;
    reasons.push("penalized: unsuitable mood for kids room");
  }

  return { product, score: Math.max(0, score), reasons };
}

function scorePhrase(
  phrase: string | undefined,
  haystack: string,
  points: number,
  reasons: string[],
  label: string,
): number {
  if (!phrase || !haystack.includes(phrase)) return 0;
  reasons.push(`matched ${label}: ${phrase}`);
  return points;
}
