import type {
  CatalogProduct,
  GeneratedPlpContent,
  LocaleConfig,
  PageTypeConfig,
  ParsedIntent,
} from "../types.server";

export interface AiGenerateInput {
  pageConfig: PageTypeConfig;
  intent: ParsedIntent;
  products: CatalogProduct[];
  locale: LocaleConfig;
  relatedPlps: Array<{ slug: string; primaryKeyword: string }>;
  brandTone: string;
}

export interface AiProvider {
  generateJson(input: AiGenerateInput): Promise<GeneratedPlpContent>;
}

export function getAiProvider(): AiProvider {
  // The mock provider keeps local development and review deterministic.
  // Real providers can be added behind this interface without changing callers.
  return new MockSeoProvider();
}

class MockSeoProvider implements AiProvider {
  async generateJson(input: AiGenerateInput): Promise<GeneratedPlpContent> {
    const { intent, products, locale, relatedPlps } = input;
    const topic = buildTopic(intent);
    const measurementNote = `Use ${locale.terminology.measurementExample} when planning wall coverage for ${locale.market}.`;

    return {
      h1: intent.primaryKeyword,
      intro: `${topic} curated for ${locale.market}. This page focuses on ${intent.primaryKeyword} and only includes products matched to the page intent, so shoppers can compare relevant wallpaper without browsing unrelated designs.`,
      sections: [
        {
          heading: `Why choose ${topic}?`,
          body: `${topic} works best when the pattern, colour, and room mood support the same buying intent. The matched products below are selected from catalogue signals such as tags, collections, and product copy.`,
        },
        {
          heading: `How to use this wallpaper in ${intent.room ?? "your space"}`,
          body: `Consider natural light, furniture tone, and installation surface before choosing a design. ${measurementNote}`,
        },
        {
          heading: "Product selection notes",
          body: `This PLP includes ${products.length} products because thin pages are held for merchant review. The result is a stronger page for shoppers and search engines.`,
        },
      ],
      faq: [
        {
          question: `What is this page about?`,
          answer: `This page is about ${intent.primaryKeyword} for shoppers in ${locale.market}. It summarizes relevant wallpaper options, buying considerations, and matched products in one self-contained page.`,
        },
        {
          question: `How were products selected?`,
          answer: "Products were selected by matching the parsed search intent against product titles, tags, descriptions, and collection membership.",
        },
        {
          question: `Is this content localized?`,
          answer: `Yes. The page is generated for ${locale.market}, using ${locale.language}, ${locale.currency}, and the ${locale.measurementSystem} measurement system.`,
        },
        {
          question: "Why are some keyword ideas not published?",
          answer: "Keyword ideas with fewer than six matching products are kept in review with noindex protection to avoid thin or misleading pages.",
        },
      ],
      schema_markup: {},
      meta_title: fitMetaTitle(`${intent.primaryKeyword} | Wild Palace`),
      meta_description: `Shop ${intent.primaryKeyword} with curated wallpaper matches, localized buying guidance, FAQs, and product recommendations.`,
      image_alt_text: products.map((product) => ({
        productId: product.id,
        alt: `${product.title} shown as a match for ${intent.primaryKeyword}`,
      })),
      internal_links: relatedPlps.map((plp) => ({
        slug: plp.slug,
        anchor: plp.primaryKeyword,
      })),
    };
  }
}

function buildTopic(intent: ParsedIntent): string {
  return [intent.color, intent.style, intent.attribute, "wallpaper", intent.room]
    .filter(Boolean)
    .join(" ");
}

function fitMetaTitle(value: string): string {
  return value.length <= 60 ? value : value.slice(0, 57).trimEnd() + "...";
}
