import type { ParsedIntent } from "../types.server";

const COLORS = [
  "midnight blue",
  "blue",
  "green",
  "pink",
  "neutral",
  "cream",
  "black",
  "white",
  "gold",
];
const ROOMS = ["living room", "bedroom", "kids room", "nursery", "bathroom", "kitchen", "hallway"];
const STYLES = ["botanical", "floral", "jungle", "art deco", "geometric", "vintage", "minimalist"];
const ATTRIBUTES = ["sustainable", "peel and stick", "removable", "luxury", "washable"];
const AUDIENCES = ["parents", "renters", "homeowners", "designers"];

export function parseIntent(keyword: string, locale = "en-us"): ParsedIntent {
  const normalized = keyword.trim().toLowerCase().replace(/\s+/g, " ");

  const intent: ParsedIntent = {
    primaryKeyword: normalized,
    locale,
  };

  intent.color = findPhrase(normalized, COLORS);
  intent.room = findPhrase(normalized, ROOMS);
  intent.style = findPhrase(normalized, STYLES);
  intent.attribute = findPhrase(normalized, ATTRIBUTES);
  intent.audience = findPhrase(normalized, AUDIENCES);

  if (normalized.includes("rent") || normalized.includes("renter")) {
    intent.useCase = "renters";
    intent.audience = intent.audience ?? "renters";
  } else if (intent.room) {
    intent.useCase = intent.room;
  } else if (intent.attribute) {
    intent.useCase = intent.attribute;
  }

  if (intent.room === "kids room") {
    intent.audience = intent.audience ?? "parents";
  }

  return intent;
}

export function buildClusterKey(intent: ParsedIntent): string {
  return [intent.locale, intent.style, intent.room, intent.useCase, intent.color, intent.attribute]
    .filter(Boolean)
    .join("|");
}

function findPhrase(text: string, phrases: string[]): string | undefined {
  return phrases.find((phrase) => text.includes(phrase));
}
