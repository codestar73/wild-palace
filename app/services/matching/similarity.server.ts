import type { ParsedIntent } from "../types.server";

const FIELD_WEIGHTS: Array<[keyof ParsedIntent, number]> = [
  ["style", 3],
  ["room", 3],
  ["useCase", 3],
  ["color", 2],
  ["attribute", 2],
  ["audience", 1],
];

export function intentSimilarity(a: ParsedIntent, b: ParsedIntent): number {
  let possible = 0;
  let matched = 0;

  for (const [field, weight] of FIELD_WEIGHTS) {
    const left = a[field];
    const right = b[field];
    if (!left && !right) continue;
    possible += weight;
    if (left && right && left === right) matched += weight;
  }

  return possible === 0 ? 0 : matched / possible;
}

export function isTooSimilar(a: ParsedIntent, b: ParsedIntent, threshold = 0.78): boolean {
  if (a.locale !== b.locale) return false;
  return intentSimilarity(a, b) >= threshold;
}
