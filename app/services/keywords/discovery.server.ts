import type { CatalogProduct } from "../types.server";

const STYLE_TERMS = ["botanical", "floral", "jungle", "art deco", "geometric", "vintage", "minimalist", "scandinavian"];
const ROOM_TERMS = ["living room", "bedroom", "kids room", "nursery", "bathroom", "kitchen", "hallway", "powder room"];
const USE_CASE_TERMS = ["peel and stick", "renters", "removable", "sustainable", "washable"];

export function discoverKeywordOpportunities(products: CatalogProduct[], limit = 20): string[] {
  const phrases = new Map<string, number>();
  const corpus = products.map(product => [product.title, product.description, ...product.tags, ...product.collections].join(" ").toLowerCase());

  for (const text of corpus) {
    for (const style of STYLE_TERMS) {
      for (const room of ROOM_TERMS) {
        if (text.includes(style) && text.includes(room)) add(phrases, `${style} wallpaper ${room}`);
      }
    }

    for (const useCase of USE_CASE_TERMS) {
      if (text.includes(useCase)) add(phrases, `${useCase} wallpaper`);
      for (const room of ROOM_TERMS) {
        if (text.includes(useCase) && text.includes(room)) add(phrases, `${useCase} wallpaper ${room}`);
      }
    }
  }

  // Fall back to collection/tag-derived ideas when the catalogue is small.
  for (const product of products) {
    for (const tag of product.tags) {
      const normalized = tag.toLowerCase().trim();
      if (normalized && normalized !== "wallpaper") add(phrases, `${normalized} wallpaper`);
    }
  }

  return [...phrases.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([keyword]) => keyword);
}

function add(map: Map<string, number>, keyword: string) {
  map.set(keyword, (map.get(keyword) ?? 0) + 1);
}
