# Wild Palace Shopify SEO PLP App

A Shopify Remix app that turns catalogue and keyword intent into localized, SEO-optimized Product Listing Pages (PLPs).

```txt
Keyword input -> Intent parsing -> Product matching -> JSON content generation -> PLP review/publish
```

The project starts from the official Shopify CLI Remix template and is installable on a Shopify development store.

## Implemented MVP scope

- Shopify embedded Remix app with OAuth/session handling from the Shopify template.
- Dashboard with recent keyword candidates and PLP statuses.
- Keyword manager with two ingestion modes:
  - auto-discovery from product titles, descriptions, tags, and collections
  - manual paste / CSV-style paste, splitting on new lines and commas
- Rule-based intent parser for style, room, colour, attribute, use case, audience, and locale.
- Hybrid product matching against Shopify title, description, handle, tags, and collection membership, with optional AI semantic review/reranking when `AI_PROVIDER=openai`.
- Merchant product-match preview with manual checkbox adjustment before generation.
- Minimum product threshold of 6 products. Below-threshold keywords are marked `needs_review` and cannot be generated.
- JSON page-type configs with prompt templates and JSON Schema output validation.
- Locale configs for `en-us`, `en-au`, and `de-de`.
- LLM abstraction with OpenAI implementation and deterministic mock provider.
- JSON-only AI generation with retry and validation before persistence.
- Similarity/cannibalization checks before generation and before publish.
- Shopify Pages API publishing.
- JSON-LD stack: `CollectionPage`, `ItemList`, `FAQPage`, and `BreadcrumbList`.
- Intent-aware product image alt text stored in generated content and rendered in the published page body.
- Canonical, hreflang, noindex draft handling, and internal PLP links.
- `llms.txt` and `sitemap-ai.xml` app routes.
- Settings UI for provider, model, default locales, brand tone, and competitor URLs.
- Seed script for sample wallpaper products.

## Setup

```bash
npm install
npm run prisma generate
npm run prisma migrate dev -- --name init
npm run dev
```

On Windows, if the Cloudflare preview tunnel returns `502 Bad Gateway` while the local URL works, run:

```bash
npm run dev:ipv4
```

This sets `NODE_OPTIONS=--dns-result-order=ipv4first`, which fixes a Windows localhost IPv4/IPv6 tunnel mismatch.

If a VPN such as Astrill still blocks `trycloudflare.com`, bypass the Cloudflare tunnel entirely and use Shopify CLI localhost mode:

```bash
npm run dev:localhost
```

This is the recommended VPN-safe development command for this machine. It is enough for local app review in the Shopify admin; public callbacks/webhooks still need a reachable tunnel or deployed URL.

## Environment

```env
SHOPIFY_API_KEY=...
SHOPIFY_API_SECRET=...
SHOPIFY_APP_URL=...
SCOPES=read_products,write_products,write_online_store_pages

# Real generation
OPENAI_API_KEY=...
AI_PROVIDER=openai
AI_MODEL=gpt-4o-mini

# Or deterministic local demo
# AI_PROVIDER=mock
# AI_MODEL=mock-seo-writer
```

The code calls `getAiProvider()` behind `AiProvider`. Switching providers is isolated to that boundary; OpenAI and mock are implemented, and Claude/Gemini would use the same `generateJson(input)` contract.

## Sample product seed

After the app has been installed and an offline Shopify session exists:

```bash
node scripts/seed-wallpapers.mjs
```

Override the target store if needed:

```bash
SHOPIFY_SEED_SHOP=your-store.myshopify.com node scripts/seed-wallpapers.mjs
```

## Architecture

```txt
app/routes
  app._index.tsx         Dashboard
  app.keywords.tsx       Keyword import, auto-discovery, parsed intent review
  app.plps.new.tsx       Product match preview and manual adjustment
  app.plps.$id.tsx       Generated PLP preview and Shopify Page publishing
  app.settings.tsx       AI/localization/brand settings
  llms[.]txt.tsx         AI crawler index route
  sitemap-ai[.]xml.tsx   AI-specific sitemap route

app/services
  ai/aiProvider.server.ts
  aiPresence/llmsTxt.server.ts
  aiPresence/sitemapAi.server.ts
  generation/configLoader.server.ts
  generation/plpGenerator.server.ts
  generation/schemaValidator.server.ts
  generation/seoBuilder.server.ts
  keywords/discovery.server.ts
  keywords/intentParser.server.ts
  matching/productMatcher.server.ts
  matching/relatedPlps.server.ts
  matching/similarity.server.ts
  shopify/products.server.ts
  shopify/publishing.server.ts
```

## How thin content is prevented

A keyword must match at least 6 products before generation. Product matching happens before AI generation. If fewer than 6 products match, the app:

1. saves the match count,
2. marks the candidate `needs_review`,
3. disables PLP generation,
4. keeps the idea out of the publishing pipeline.

Draft/ready PLPs remain `noindex` until the final publish action succeeds.

## What happens when a query matches fewer than 6 products?

The candidate is surfaced to the merchant as `needs_review`. The merchant can improve catalogue tagging, adjust the keyword, or reject it. The app does not publish thin or misleading pages.

## Product matching strategy

Product matching is intentionally hybrid rather than substring-only:

1. A deterministic scorer creates a candidate set from catalogue evidence in product titles, descriptions, handles, tags, and collection membership.
2. Hard safety exclusions run before and after AI review. For example, child-oriented intents such as `kids room`, `nursery`, or `parents` exclude dark, moody, gothic, black, dramatic, horror, or otherwise adult/intense wallpapers.
3. When `AI_PROVIDER=openai` and `OPENAI_API_KEY` are configured, the candidate set is passed to a strict matching prompt. The model returns JSON only: product id, include/exclude decision, score, and reasons. Only products with `decision: include` and score `>= 60` are eligible.
4. If AI matching fails or is not configured, the app falls back to the deterministic matcher so local review still works.

This keeps LLM judgement focused on semantic fit and synonyms while preserving deterministic guardrails and the 6-product publishing threshold.

## Prompt and page differentiation strategy

Each page type is controlled by JSON config under `app/config/page-types`. The generation brief includes:

- parsed intent JSON,
- matched product JSON,
- locale JSON,
- related published PLPs,
- brand tone,
- output schema.

Adjacent queries receive different products, room/use-case context, locale terms, internal links, and buying guidance. The model is instructed to return JSON only. Responses are validated against the configured schema and retried once; invalid output is never published.

## How related PLPs link to each other

Published PLPs are scored against the new page intent using weighted intent similarity. The highest-scoring pages are passed into the AI brief and rendered as `internal_links`. This means a page like `botanical wallpaper living room` can link to related style or room pages, and newly generated pages can reference existing topical clusters.

## Publishing mechanism choice

This MVP uses the Shopify Pages API.

Why:

- It creates real Shopify-hosted landing pages on a dev store.
- It is simple for reviewers to install and verify.
- It keeps the test focused on the core loop and SEO pipeline.

Tradeoff: for production-scale PLP management, Metaobjects plus an app-proxy/theme renderer would give stronger field-level structure, reusable rendering, and better root-level files such as `/llms.txt`.

## Multi-locale design

Locales are configuration-driven:

```txt
app/config/locales/en-us.json
app/config/locales/en-au.json
app/config/locales/de-de.json
```

A locale defines language, market, currency, measurement system, URL prefix, and terminology. Adding a new market means adding another locale JSON file and selecting it in the merchant UI/settings. The generation prompt receives locale JSON directly, so language, units, terminology, currency, slug/canonical path, and hreflang can change without refactoring the pipeline.

## AI retrieval optimization

The app is designed for Google and AI answer engines:

- `llms.txt` route provides a plain-language index of the store and published PLPs.
- `sitemap-ai.xml` exposes quality-approved PLPs with keyword, intent, locale, and product count.
- FAQ answers are standalone and directly citable.
- Intros explicitly declare the page topic in the first 100 words.
- JSON-LD includes `CollectionPage`, `ItemList`, `FAQPage`, and `BreadcrumbList`.
- Published pages include intent-aware alt text and related PLP links.

## Cannibalization prevention

The MVP uses three layers:

1. **Keyword clustering before generation** via `locale|style|room|useCase|color|attribute` cluster keys.
2. **Similarity check before generation and publish** using weighted intent similarity.
3. **Canonical consolidation** by storing `canonicalPlpId` and marking near-duplicates `blocked_duplicate` + `noindex`.

Definition of “too similar”: same locale and weighted intent similarity `>= 0.78`.

## Known gaps and next steps

1. Add Claude and Gemini provider classes behind the existing `AiProvider` interface.
2. Replace CSV-style paste with a dedicated CSV file upload component.
3. Move `llms.txt` to true store-root hosting through a production theme/app-proxy approach.
4. Add richer hreflang grouping for all locale variants of the same canonical intent.
5. Add automated tests for parsing, matching, schema validation, duplication, and SEO output.
6. Update existing related PLP links when a new PLP is published, not only during generation.

## Example generated PLPs

### 1. Style-based: botanical x living room

```json
{
  "h1": "botanical wallpaper living room",
  "intro": "Botanical wallpaper living room is a curated guide for shoppers comparing leafy, nature-led wallpaper designs for social spaces. The products below are selected from catalogue signals such as botanical tags, living-room context, product descriptions, and collection membership.",
  "sections": [
    { "heading": "Choosing botanical wallpaper for a living room", "body": "Look for patterns with enough scale to hold a feature wall without overwhelming sofas, artwork, and natural light." },
    { "heading": "How the products were matched", "body": "The matcher prioritised botanical style terms, living room references, green and nature-led tags, and premium wallpaper descriptions." },
    { "heading": "Buying and styling notes", "body": "For US buyers, measurements and planning guidance should use feet and inches, with clear notes about roll coverage and wall width." }
  ],
  "faq": [
    { "question": "What is botanical wallpaper for living rooms?", "answer": "Botanical wallpaper for living rooms is wallpaper with leaf, plant, floral, or garden-inspired motifs selected for shared living spaces rather than bedrooms or nurseries." },
    { "question": "How were these wallpapers selected?", "answer": "Products were selected by matching the keyword intent against Shopify product titles, descriptions, tags, handles, and collection names." },
    { "question": "Can botanical wallpaper work in a small living room?", "answer": "Yes. Smaller living rooms usually benefit from lighter botanical palettes, medium-scale motifs, and one intentional feature wall." },
    { "question": "Why are unrelated dark wallpapers excluded?", "answer": "The matcher penalizes unsuitable moods for sensitive room intents and requires catalogue evidence that products fit the target page." }
  ],
  "schema_markup": {},
  "meta_title": "Botanical Wallpaper Living Room | Wild Palace",
  "meta_description": "Shop botanical living room wallpaper with curated product matches, buying guidance, FAQs, and styling tips.",
  "image_alt_text": [
    { "productId": "gid://shopify/Product/1", "alt": "Sage botanical wallpaper matched for a living room feature wall" }
  ],
  "internal_links": [
    { "slug": "botanical-wallpaper-bedroom", "anchor": "botanical wallpaper bedroom" }
  ]
}
```

### 2. Use-case-based: peel and stick for renters

```json
{
  "h1": "peel and stick wallpaper for renters",
  "intro": "Peel and stick wallpaper for renters helps apartment dwellers find removable wallpaper that can refresh a room without a permanent installation. This page focuses on renter-safe product matches, easier application, and low-commitment styling.",
  "sections": [
    { "heading": "Why renters choose peel and stick wallpaper", "body": "Removable wallpaper gives renters a way to personalize apartments while reducing the risk of permanent wall changes." },
    { "heading": "Product matching logic", "body": "Products are selected when tags and descriptions mention peel and stick, removable installation, renters, apartments, or easy install." },
    { "heading": "Installation considerations", "body": "Clean, smooth walls and careful measurement are more important than aggressive adhesive strength for renter-friendly installations." }
  ],
  "faq": [
    { "question": "Is peel and stick wallpaper suitable for renters?", "answer": "Peel and stick wallpaper can be suitable for renters when it is explicitly removable and applied to clean, smooth, well-painted walls." },
    { "question": "Will removable wallpaper damage walls?", "answer": "Removable wallpaper is designed to reduce damage risk, but results depend on wall condition, paint quality, humidity, and removal technique." },
    { "question": "How were renter-friendly products selected?", "answer": "The app matched products using renter, removable, peel and stick, apartment, and easy-install catalogue signals." },
    { "question": "Why does the app require at least six products?", "answer": "The six-product minimum prevents thin PLPs that would not give renters enough meaningful options to compare." }
  ],
  "schema_markup": {},
  "meta_title": "Peel and Stick Wallpaper for Renters",
  "meta_description": "Find removable peel and stick wallpaper for renters with curated product matches and practical apartment guidance.",
  "image_alt_text": [
    { "productId": "gid://shopify/Product/5", "alt": "Removable linen peel and stick wallpaper for renter-friendly apartment decor" }
  ],
  "internal_links": []
}
```

### 3. Non-English locale: German

```json
{
  "h1": "botanische tapete wohnzimmer",
  "intro": "Botanische Tapete Wohnzimmer ist eine lokalisierte Produktseite für Käuferinnen und Käufer in Deutschland, die natürliche Tapetenmotive für Wohnräume suchen. Die Auswahl berücksichtigt deutsche Begriffe, metrische Maße und EUR im strukturierten SEO-Kontext.",
  "sections": [
    { "heading": "Botanische Tapeten im Wohnzimmer einsetzen", "body": "Blatt- und Pflanzenmotive wirken besonders gut, wenn Farben, Möbel und Tageslicht zusammen ein ruhiges Gesamtbild ergeben." },
    { "heading": "Lokale Kaufberatung", "body": "Für Deutschland nutzt die Seite metrische Maße wie Zentimeter und Meter sowie EUR-bezogene Schema-Daten." },
    { "heading": "Warum diese Produkte passen", "body": "Die Produktauswahl basiert auf botanischen Tags, Wohnraum-Hinweisen, Beschreibungen und Kollektionen im Shopify-Katalog." }
  ],
  "faq": [
    { "question": "Worum geht es auf dieser Seite?", "answer": "Diese Seite behandelt botanische Tapeten für Wohnzimmer und zeigt passende Produkte, Kaufhinweise und häufige Fragen für den deutschen Markt." },
    { "question": "Welche Maße werden verwendet?", "answer": "Für den deutschen Markt verwendet die Seite metrische Maße wie Zentimeter und Meter." },
    { "question": "Wie wurden die Produkte ausgewählt?", "answer": "Die Produkte wurden anhand von Titeln, Tags, Beschreibungen und Kollektionen mit botanischem und wohnzimmerbezogenem Bezug ausgewählt." },
    { "question": "Warum gibt es lokalisierte Varianten?", "answer": "Lokalisierte Varianten unterscheiden Sprache, Begriffe, Maßeinheiten, Währung, Slug, Canonical-URL und hreflang-Signale." }
  ],
  "schema_markup": {},
  "meta_title": "Botanische Tapete Wohnzimmer",
  "meta_description": "Entdecken Sie botanische Tapeten fürs Wohnzimmer mit kuratierter Produktauswahl, FAQ und lokaler Kaufberatung.",
  "image_alt_text": [
    { "productId": "gid://shopify/Product/8", "alt": "Botanische grüne Tapete als passende Auswahl für ein Wohnzimmer in Deutschland" }
  ],
  "internal_links": []
}
```
