import prisma from "../../db.server";
import { getAiProvider } from "../ai/aiProvider.server";
import type { CatalogProduct, GeneratedPlpContent, ParsedIntent } from "../types.server";
import { loadLocaleConfig, loadPageTypeConfig } from "./configLoader.server";
import { buildSeoJson, buildSlug } from "./seoBuilder.server";
import { validateJsonSchema } from "./schemaValidator.server";

export async function generatePlpDraft({
  shop,
  keywordCandidateId,
  intent,
  products,
  pageTypeId,
}: {
  shop: string;
  keywordCandidateId?: string;
  intent: ParsedIntent;
  products: CatalogProduct[];
  pageTypeId: string;
}) {
  const [pageConfig, localeConfig, settings, relatedPlps] = await Promise.all([
    loadPageTypeConfig(pageTypeId),
    loadLocaleConfig(intent.locale),
    prisma.appSettings.upsert({
      where: { shop },
      update: {},
      create: { shop },
    }),
    prisma.plpPage.findMany({
      where: { shop, status: "published" },
      select: { slug: true, primaryKeyword: true },
      take: 6,
    }),
  ]);

  const aiProvider = getAiProvider();
  let content: GeneratedPlpContent | null = null;
  let validationErrors: string[] = [];

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    content = await aiProvider.generateJson({
      pageConfig,
      intent,
      products,
      locale: localeConfig,
      relatedPlps,
      brandTone: settings.brandTone,
    });

    validationErrors = validateJsonSchema(content, pageConfig.output_schema);
    if (validationErrors.length === 0) break;
  }

  if (!content || validationErrors.length > 0) {
    throw new Error(`Generated content failed schema validation: ${validationErrors.join(", ")}`);
  }

  const slug = buildSlug(intent);
  const seo = buildSeoJson({ content, products, locale: localeConfig, slug });

  return prisma.plpPage.upsert({
    where: { shop_locale_slug: { shop, locale: intent.locale, slug } },
    update: {
      keywordCandidateId,
      primaryKeyword: intent.primaryKeyword,
      status: "ready",
      intentJson: JSON.stringify(intent),
      productIdsJson: JSON.stringify(products.map((product) => product.id)),
      contentJson: JSON.stringify(content),
      seoJson: JSON.stringify(seo),
      noindex: false,
      productCount: products.length,
    },
    create: {
      shop,
      keywordCandidateId,
      primaryKeyword: intent.primaryKeyword,
      locale: intent.locale,
      slug,
      status: "ready",
      intentJson: JSON.stringify(intent),
      productIdsJson: JSON.stringify(products.map((product) => product.id)),
      contentJson: JSON.stringify(content),
      seoJson: JSON.stringify(seo),
      noindex: false,
      productCount: products.length,
    },
  });
}

export function parseGeneratedContent(contentJson: string | null): GeneratedPlpContent | null {
  return contentJson ? (JSON.parse(contentJson) as GeneratedPlpContent) : null;
}
