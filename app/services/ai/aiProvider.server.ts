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
  const provider = process.env.AI_PROVIDER ?? "mock";

  if (provider === "openai") {
    return new OpenAiSeoProvider({
      apiKey: requiredEnv("OPENAI_API_KEY"),
      model: process.env.AI_MODEL ?? "gpt-4o-mini",
    });
  }

  // The mock provider keeps local development and review deterministic.
  return new MockSeoProvider();
}

class OpenAiSeoProvider implements AiProvider {
  private readonly options: { apiKey: string; model: string };

  constructor(options: { apiKey: string; model: string }) {
    this.options = options;
  }

  async generateJson(input: AiGenerateInput): Promise<GeneratedPlpContent> {
    const prompt = buildOpenAiPrompt(input);
    let lastError: unknown;

    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const response = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${this.options.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: this.options.model,
            temperature: input.pageConfig.generation.temperature,
            response_format: { type: "json_object" },
            messages: [
              {
                role: "system",
                content: `${input.pageConfig.generation.system_prompt}\nReturn only valid JSON. Match the provided output schema exactly. Do not include markdown or commentary.`,
              },
              {
                role: "user",
                content: attempt === 1
                  ? prompt
                  : `${prompt}\n\nPrevious output was invalid or incomplete. Return a complete JSON object matching the schema exactly.`,
              },
            ],
          }),
        });

        if (!response.ok) {
          throw new Error(`OpenAI request failed: ${response.status} ${await response.text()}`);
        }

        const payload = await response.json() as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = payload.choices?.[0]?.message?.content;
        if (!content) throw new Error("OpenAI response did not include message content");

        return JSON.parse(content) as GeneratedPlpContent;
      } catch (error) {
        lastError = error;
      }
    }

    throw lastError instanceof Error ? lastError : new Error("OpenAI generation failed");
  }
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

function buildOpenAiPrompt(input: AiGenerateInput): string {
  const { pageConfig, intent, products, locale, relatedPlps, brandTone } = input;
  const template = pageConfig.generation.user_prompt_template
    .replace("{intent_json}", JSON.stringify(intent, null, 2))
    .replace("{products_json}", JSON.stringify(products, null, 2))
    .replace("{locale_json}", JSON.stringify(locale, null, 2))
    .replace("{related_plps_json}", JSON.stringify(relatedPlps, null, 2));

  return `${template}\n\nBRAND_TONE: ${brandTone}\nSECTION_COUNT: ${pageConfig.generation.section_count}\nOUTPUT_SCHEMA: ${JSON.stringify(pageConfig.output_schema, null, 2)}\n\nRules:\n- h1 must exactly match the primary keyword.\n- intro must clearly declare the page topic in the first 100 words.\n- meta_title must be 60 characters or fewer and written for click-through rate.\n- FAQ answers must be standalone and directly citable by AI answer engines.\n- image_alt_text must include one intent-aware alt text entry per product id.\n- internal_links must use related PLPs when relevant.\n- Localize language, terminology, measurement system, and currency for the target locale.\n- Do not invent products, prices, URLs, or product ids.`;
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required when AI_PROVIDER=openai`);
  return value;
}

function buildTopic(intent: ParsedIntent): string {
  return [intent.color, intent.style, intent.attribute, "wallpaper", intent.room]
    .filter(Boolean)
    .join(" ");
}

function fitMetaTitle(value: string): string {
  return value.length <= 60 ? value : value.slice(0, 57).trimEnd() + "...";
}
