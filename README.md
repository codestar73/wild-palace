# Wild Palace Shopify SEO PLP App

A Shopify Remix app for generating localized, SEO-optimized product listing pages (PLPs) from keyword intent and Shopify catalog matches.

This project starts from the official Shopify Remix app template and implements the coding-test core loop:

```txt
Keyword input -> Intent parsing -> Product matching -> JSON content generation -> PLP review/publish
```

## Current MVP scope

Implemented:

- Shopify embedded Remix app scaffold.
- Keyword manager with manual paste import.
- Rule-based intent parser for style, room, colour, attribute, use case, audience, and locale.
- Product matching against Shopify product title, description, tags, handle, and collections.
- Minimum product threshold: pages with fewer than 6 matches are marked `needs_review` and cannot be generated/published from the UI.
- JSON page-type config files with output schema definitions.
- Locale config files for `en-us`, `en-au`, and `de-de`.
- Provider abstraction boundary for AI generation.
- OpenAI provider selected by `AI_PROVIDER=openai` and `OPENAI_API_KEY`.
- Deterministic mock SEO generator for local review without an API key.
- JSON schema validation with retry before PLP draft persistence.
- Draft PLP preview and Shopify Page publishing flow.
- Generated `llms.txt` and `sitemap-ai.xml` routes.

Not fully productionized yet:

- Claude/Gemini provider implementations; OpenAI is implemented and the interface is provider-agnostic.
- CSV upload UI; manual paste is implemented first because it exercises the same ingestion path.
- Full semantic keyword embeddings; the MVP uses structured-intent clustering and weighted similarity.
- Theme-level root hosting for `llms.txt`; current route is app-hosted and documents the production path.

## Setup

```bash
npm install
npm run prisma generate
npm run prisma migrate dev -- --name init
npm run dev
```

On Windows, if the Cloudflare preview tunnel returns `502 Bad Gateway` while the local URL works, run the IPv4-safe dev script instead:

```bash
npm run dev:ipv4
```

Shopify CLI login and app linking are still required for a real development store.

## Environment

```env
SHOPIFY_API_KEY=...
SHOPIFY_API_SECRET=...
SHOPIFY_APP_URL=...
SCOPES=read_products,write_pages
AI_PROVIDER=mock
AI_MODEL=mock-seo-writer
# For real AI generation:
# OPENAI_API_KEY=...
# AI_PROVIDER=openai
# AI_MODEL=gpt-4o-mini
```

The MVP defaults to a mock provider so reviewers can inspect the complete flow without a paid LLM key. Set `AI_PROVIDER=openai` with `OPENAI_API_KEY` to use OpenAI for live JSON generation.

## Architecture

```txt
app/routes
  app.keywords.tsx       Keyword import and parsed intent review
  app.plps.new.tsx       Product match preview and PLP draft generation
  app.plps.$id.tsx       Generated PLP preview and Shopify Page publishing
  llms[.]txt.tsx         AI crawler index route
  sitemap-ai[.]xml.tsx   AI-specific sitemap route

app/services
  keywords/intentParser.server.ts
  matching/productMatcher.server.ts
  matching/similarity.server.ts
  generation/configLoader.server.ts
  generation/plpGenerator.server.ts
  generation/schemaValidator.server.ts
  generation/seoBuilder.server.ts
  ai/aiProvider.server.ts
  shopify/products.server.ts
  shopify/publishing.server.ts
  aiPresence/llmsTxt.server.ts
  aiPresence/sitemapAi.server.ts
```

## How thin content is prevented

A PLP must match at least 6 products before it can be generated. Product matching happens before content generation. If fewer than 6 products match, the keyword candidate is marked:

```txt
needs_review
```

and the UI disables generation. In production, these pages should remain `noindex` until a merchant manually adjusts the product set or rejects the keyword.

## What happens when a query matches fewer than 6 products?

The app:

1. Saves the match count.
2. Sets the keyword status to `needs_review`.
3. Blocks PLP generation from the preview page.
4. Explains why the keyword cannot be published.

This avoids publishing weak pages that would be bad for users and risky for search quality.

## Prompt and page differentiation strategy

Each page type is controlled by JSON config under:

```txt
app/config/page-types
```

The config defines:

- page metadata
- SEO templates
- generation prompt
- output schema

The generation brief includes:

- parsed intent JSON
- matched products JSON
- locale JSON
- related PLPs
- brand tone

That means adjacent pages are differentiated by real intent and product data, not only keyword substitution. For example, `botanical wallpaper living room` and `botanical wallpaper bedroom` receive different room context, buying considerations, internal links, and product matches.

## How related PLPs link to each other

The generation service loads existing published PLPs and passes them into the generation brief. Generated content includes `internal_links`, rendered during Shopify Page publishing.

MVP relation logic is simple: use recent published PLPs. Production should improve this by scoring shared style, room, use case, colour, and audience.

## Publishing mechanism choice

This MVP uses the Shopify Pages API.

Why:

- It is straightforward to test on a development store.
- It creates real Shopify-hosted landing pages.
- It keeps the coding test focused on data flow, SEO validation, and architecture.

Tradeoff:

- For a production-scale PLP system, Metaobjects plus a theme/app-proxy renderer may be better because content fields, schema, and locale variants can be managed more structurally.

## Multi-locale design

Locale is config-driven:

```txt
app/config/locales/en-us.json
app/config/locales/en-au.json
app/config/locales/de-de.json
```

A locale config defines:

- language
- market
- currency
- measurement system
- URL prefix
- market terminology

Adding a new locale should mean adding a new JSON file and selecting it in the UI. No matching or generation code should need to change.

## AI retrieval optimization

The app supports AI discoverability through:

- `llms.txt`: plain-language store and PLP index.
- `sitemap-ai.xml`: curated metadata sitemap for quality-approved PLPs.
- Standalone FAQ answers.
- First paragraph that clearly declares the page topic.
- JSON-LD stack including `CollectionPage`, `ItemList`, `FAQPage`, and `BreadcrumbList`.

## Cannibalization prevention

The MVP implements the first layer with structured cluster keys:

```txt
locale|style|room|useCase|color|attribute
```

It also includes a weighted `intentSimilarity` helper. Production publishing should use this before final publish to block or canonicalize pages that are too close to existing PLPs.

Definition of “too similar” in the current helper:

```txt
same locale and weighted intent similarity >= 0.78
```

## Known gaps and next steps

1. Add Claude and Gemini providers behind `AiProvider` using the same JSON-generation contract as OpenAI.
2. Add CSV upload beside manual paste.
3. Add merchant-side manual product adjustment before generation.
4. Enforce similarity blocking before publish, not only as a helper.
5. Add hreflang groups across locale variants.
6. Store `llms.txt` at the Shopify root through a production-appropriate mechanism.
7. Add automated tests for intent parsing, matching, schema validation, and SEO output.

## Example generated PLPs

### 1. Style-based: botanical x living room

```json
{
  "h1": "botanical wallpaper living room",
  "intro": "Botanical wallpaper living room curated for the United States...",
  "sections": [
    { "heading": "Why choose botanical wallpaper living room?", "body": "..." },
    { "heading": "How to use this wallpaper in living room", "body": "..." },
    { "heading": "Product selection notes", "body": "..." }
  ],
  "faq": [
    { "question": "What is this page about?", "answer": "This page is about botanical wallpaper living room..." }
  ]
}
```

### 2. Use-case: peel and stick for renters

```json
{
  "h1": "peel and stick wallpaper for renters",
  "intro": "Peel and stick wallpaper for renters focused on removable, low-commitment decorating...",
  "sections": [],
  "faq": []
}
```

### 3. Non-English locale: German

```json
{
  "h1": "botanische tapete wohnzimmer",
  "intro": "Eine lokalisierte PLP für Käuferinnen und Käufer in Deutschland mit EUR, metrischen Maßen und deutscher Terminologie.",
  "sections": [],
  "faq": []
}
```
