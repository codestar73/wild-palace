import type { JsonSchema } from "../types.server";

export function validateJsonSchema(value: unknown, schema: JsonSchema): string[] {
  const errors: string[] = [];

  if (schema.type === "object" && (!value || typeof value !== "object" || Array.isArray(value))) {
    return ["Output must be an object"];
  }

  const record = value as Record<string, unknown>;

  for (const field of schema.required ?? []) {
    if (record[field] === undefined || record[field] === null) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  for (const [field, rule] of Object.entries(schema.properties ?? {})) {
    const fieldValue = record[field];
    if (fieldValue === undefined || fieldValue === null) continue;

    if (rule.type === "array") {
      if (!Array.isArray(fieldValue)) {
        errors.push(`${field} must be an array`);
      } else if (rule.minItems && fieldValue.length < rule.minItems) {
        errors.push(`${field} must contain at least ${rule.minItems} items`);
      }
    }

    if (rule.type === "string") {
      if (typeof fieldValue !== "string") {
        errors.push(`${field} must be a string`);
      } else if (rule.maxLength && fieldValue.length > rule.maxLength) {
        errors.push(`${field} must be ${rule.maxLength} characters or fewer`);
      }
    }

    if (rule.type === "object" && (!fieldValue || typeof fieldValue !== "object" || Array.isArray(fieldValue))) {
      errors.push(`${field} must be an object`);
    }
  }

  return errors;
}
