import type { CatalogProduct, ParsedIntent, ProductMatch } from "../types.server";

const MINIMUM_PRODUCTS_TO_PUBLISH = 6;
const MAX_PRODUCTS_FOR_AI_REVIEW = 24;
const KIDS_NEGATIVE_TERMS = ["dark", "moody", "black", "gothic", "dramatic", "noir", "storm", "midnight"];
const POSITIVE_FALLBACK_SCORE = 2;

export { MINIMUM_PRODUCTS_TO_PUBLISH };

export async function matchProducts(intent: ParsedIntent, products: CatalogProduct[]): Promise<ProductMatch[]> {
  const ruleMatches = matchProductsByRules(intent, products);

  if (!canUseAiMatching()) {
    return ruleMatches;
  }

  try {
    return await matchProductsWithAi(intent, products, ruleMatches);
  } catch (error) {
    console.warn("AI product matching failed; falling back to deterministic rules", error);
    return ruleMatches;
  }
}

export function matchProductsByRules(intent: ParsedIntent, products: CatalogProduct[]): ProductMatch[] {
  return products
    .map((product) => scoreProduct(intent, product))
    .filter((match) => match.score > 0 && !hasHardExclusion(intent, match.product))
    .sort((a, b) => b.score - a.score);
}

export function isPublishableMatch(matches: ProductMatch[]): boolean {
  return matches.length >= MINIMUM_PRODUCTS_TO_PUBLISH;
}

async function matchProductsWithAi(
  intent: ParsedIntent,
  products: CatalogProduct[],
  ruleMatches: ProductMatch[],
): Promise<ProductMatch[]> {
  const candidates = buildAiCandidateSet(intent, products, ruleMatches);
  if (candidates.length === 0) return [];

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.AI_MATCHING_MODEL ?? process.env.AI_MODEL ?? "gpt-4o-mini",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are a strict ecommerce SEO product matcher for Shopify wallpaper PLPs.
Return only valid JSON in this exact shape: {"matches":[{"productId":"...","score":0-100,"decision":"include|exclude","reasons":["..."]}]}.
Only include products with clear catalogue evidence from title, description, tags, or collections.
Accuracy is more important than volume.
Hard rule: kids room, nursery, parents, or child-oriented intents must exclude dark, moody, gothic, black, dramatic, adult, horror, or overly intense wallpapers even when they match colour/style terms.
Exclude products that merely match the word wallpaper but miss the specific room, style, colour, attribute, or use-case intent.
Use semantic judgement for synonyms, e.g. child bedroom may match kids room, removable may match peel and stick, eco may match sustainable.
A product needs score >= 60 to be a safe include.`, 
        },
        {
          role: "user",
          content: JSON.stringify({
            intent,
            minimumProductsToPublish: MINIMUM_PRODUCTS_TO_PUBLISH,
            products: candidates.map(({ product, score, reasons }) => ({
              id: product.id,
              title: product.title,
              handle: product.handle,
              description: truncate(product.description, 700),
              tags: product.tags,
              collections: product.collections,
              ruleScore: score,
              ruleReasons: reasons,
            })),
          }),
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI product matching failed: ${response.status} ${await response.text()}`);
  }

  const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("AI product matching response did not include content");

  const parsed = JSON.parse(content) as { matches?: Array<{ productId?: string; score?: number; decision?: string; reasons?: string[] }> };
  const byId = new Map(candidates.map((match) => [match.product.id, match]));

  return (parsed.matches ?? [])
    .filter((match) => match.productId && match.decision === "include" && typeof match.score === "number" && match.score >= 60)
    .map((match) => {
      const ruleMatch = byId.get(match.productId!);
      if (!ruleMatch) return null;
      return {
        product: ruleMatch.product,
        score: Math.round(match.score!),
        reasons: [
          "AI semantic match approved",
          ...(match.reasons?.slice(0, 3) ?? []),
          ...ruleMatch.reasons.map((reason) => `rule: ${reason}`),
        ],
      } satisfies ProductMatch;
    })
    .filter((match): match is ProductMatch => Boolean(match))
    .filter((match) => !hasHardExclusion(intent, match.product))
    .sort((a, b) => b.score - a.score);
}

function buildAiCandidateSet(intent: ParsedIntent, products: CatalogProduct[], ruleMatches: ProductMatch[]): ProductMatch[] {
  const candidates = new Map<string, ProductMatch>();

  for (const match of ruleMatches.slice(0, MAX_PRODUCTS_FOR_AI_REVIEW)) {
    candidates.set(match.product.id, match);
  }

  for (const product of products) {
    if (candidates.size >= MAX_PRODUCTS_FOR_AI_REVIEW) break;
    if (hasHardExclusion(intent, product)) continue;

    const weakMatch = scoreProduct(intent, product, POSITIVE_FALLBACK_SCORE);
    if (weakMatch.score > 0) {
      candidates.set(product.id, weakMatch);
    }
  }

  return [...candidates.values()];
}

function scoreProduct(intent: ParsedIntent, product: CatalogProduct, minimumPositiveScore = 1): ProductMatch {
  const haystack = productHaystack(product);

  let score = 0;
  const reasons: string[] = [];

  score += scorePhrase(intent.style, haystack, 4, reasons, "style");
  score += scorePhrase(intent.room, haystack, 4, reasons, "room");
  score += scorePhrase(intent.color, haystack, 3, reasons, "color");
  score += scorePhrase(intent.attribute, haystack, 3, reasons, "attribute");
  score += scorePhrase(intent.useCase, haystack, 2, reasons, "use case");
  score += scorePhrase(intent.audience, haystack, 2, reasons, "audience");

  if (hasHardExclusion(intent, product)) {
    reasons.push("excluded: unsuitable mood for kids/child-oriented intent");
    return { product, score: 0, reasons };
  }

  return { product, score: score >= minimumPositiveScore ? score : 0, reasons };
}

function hasHardExclusion(intent: ParsedIntent, product: CatalogProduct): boolean {
  const childOriented = [intent.room, intent.useCase, intent.audience, intent.primaryKeyword]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .match(/kids?|children|child|nursery|parents?/);

  return Boolean(childOriented && KIDS_NEGATIVE_TERMS.some((term) => productHaystack(product).includes(term)));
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

function productHaystack(product: CatalogProduct): string {
  return [
    product.title,
    product.description,
    product.handle,
    ...product.tags,
    ...product.collections,
  ]
    .join(" ")
    .toLowerCase();
}

function canUseAiMatching(): boolean {
  return (process.env.AI_PROVIDER ?? "mock") === "openai" && Boolean(process.env.OPENAI_API_KEY);
}

function truncate(value: string, maxLength: number): string {
  return value.length <= maxLength ? value : `${value.slice(0, maxLength).trimEnd()}...`;
}
