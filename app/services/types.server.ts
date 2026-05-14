export type PlpStatus =
  | "draft"
  | "needs_review"
  | "ready"
  | "published"
  | "blocked_duplicate"
  | "failed";

export interface ParsedIntent {
  primaryKeyword: string;
  style?: string;
  room?: string;
  color?: string;
  attribute?: string;
  useCase?: string;
  audience?: string;
  locale: string;
}

export interface CatalogProduct {
  id: string;
  title: string;
  handle: string;
  description: string;
  tags: string[];
  collections: string[];
  imageUrl?: string;
  previewUrl?: string;
  price?: string;
  currencyCode?: string;
}

export interface ProductMatch {
  product: CatalogProduct;
  score: number;
  reasons: string[];
}

export interface LocaleConfig {
  locale: string;
  language: string;
  market: string;
  currency: string;
  measurementSystem: "imperial" | "metric";
  urlPrefix: string;
  terminology: Record<string, string>;
}

export interface PageTypeConfig {
  id: string;
  category: string;
  meta: {
    title: string;
    description: string;
  };
  seo: {
    title_template: string;
    description_template: string;
    keywords_template: string[];
  };
  generation: {
    temperature: number;
    section_count: number;
    system_prompt: string;
    user_prompt_template: string;
  };
  output_schema: JsonSchema;
}

export interface JsonSchema {
  type: "object";
  required?: string[];
  properties?: Record<string, JsonSchemaProperty>;
}

export interface JsonSchemaProperty {
  type: "string" | "array" | "object";
  minItems?: number;
  maxLength?: number;
}

export interface GeneratedPlpContent {
  h1: string;
  intro: string;
  sections: Array<{ heading: string; body: string }>;
  faq: Array<{ question: string; answer: string }>;
  schema_markup: Record<string, unknown>;
  meta_title: string;
  meta_description: string;
  image_alt_text: Array<{ productId: string; alt: string }>;
  internal_links?: Array<{ slug: string; anchor: string }>;
}
