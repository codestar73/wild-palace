import type { AdminApiContext } from "@shopify/shopify-app-remix/server";
import type { CatalogProduct, GeneratedPlpContent } from "../types.server";

interface SeoPayload {
  canonical: string;
  hreflang: Array<{ locale: string; url: string }>;
  noindex: boolean;
  jsonLd: Record<string, unknown>;
}

export async function publishPlpPage({
  admin,
  title,
  slug,
  content,
  seo,
  products,
}: {
  admin: AdminApiContext;
  title: string;
  slug: string;
  content: GeneratedPlpContent;
  seo: SeoPayload;
  products: CatalogProduct[];
}): Promise<string> {
  const html = renderPlpHtml(content, seo, products);
  const response = await admin.graphql(
    `#graphql
      mutation WildPalaceCreatePage($page: PageCreateInput!) {
        pageCreate(page: $page) {
          page { id handle }
          userErrors { field message }
        }
      }`,
    {
      variables: {
        page: {
          title,
          handle: slug,
          body: html,
          isPublished: true,
        },
      },
    },
  );

  const json = await response.json();
  const errors = json.data?.pageCreate?.userErrors ?? [];
  if (errors.length > 0) {
    throw new Error(errors.map((error: { message: string }) => error.message).join(", "));
  }

  return json.data.pageCreate.page.id;
}

function renderPlpHtml(content: GeneratedPlpContent, seo: SeoPayload, products: CatalogProduct[]): string {
  const sections = (content.sections ?? [])
    .map((section) => `<section><h2>${escapeHtml(section.heading)}</h2><p>${escapeHtml(section.body)}</p></section>`)
    .join("\n");
  const faqs = (content.faq ?? [])
    .map((item) => `<h3>${escapeHtml(item.question)}</h3><p>${escapeHtml(item.answer)}</p>`)
    .join("\n");
  const links = (content.internal_links ?? [])
    .map((link) => `<li><a href="/pages/${escapeHtml(link.slug)}">${escapeHtml(link.anchor)}</a></li>`)
    .join("\n");
  const hreflang = (seo.hreflang ?? [])
    .map((link) => `<link rel="alternate" hreflang="${escapeHtml(link.locale)}" href="${escapeHtml(link.url)}" />`)
    .join("\n");
  const productCards = products
    .map((product) => {
      const productUrl = escapeHtml(product.previewUrl || `/products/${product.handle}`);
      const imageUrl = product.imageUrl || buildPlaceholderImage(product.title);
      const image = `<a href="${productUrl}"><img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(findProductAltText(content, product))}" loading="lazy" style="width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:8px;background:#f3efe8;" /></a>`;
      const price = product.price ? `<p>${escapeHtml(product.currencyCode ?? "")} ${escapeHtml(product.price)}</p>` : "";

      return `<li style="list-style:none;">
${image}
<h3><a href="${productUrl}">${escapeHtml(product.title)}</a></h3>
${price}
</li>`;
    })
    .join("\n");

  return `<article data-generated-by="wild-palace-seo-plp">
<link rel="canonical" href="${escapeHtml(seo.canonical)}" />
${hreflang}
${seo.noindex ? `<meta name="robots" content="noindex,nofollow" />` : ""}
<script type="application/ld+json">${escapeHtml(JSON.stringify(seo.jsonLd))}</script>
<h1>${escapeHtml(content.h1)}</h1>
<p>${escapeHtml(content.intro)}</p>
${productCards ? `<section><h2>Shop matched products</h2><ul style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:24px;padding:0;">${productCards}</ul></section>` : ""}
${sections}
${faqs ? `<section><h2>Frequently asked questions</h2>${faqs}</section>` : ""}
${links ? `<section><h2>Related wallpaper guides</h2><ul>${links}</ul></section>` : ""}
</article>`;
}

function findProductAltText(content: GeneratedPlpContent, product: CatalogProduct): string {
  const altText = (content.image_alt_text ?? []).find((item) => item.productId === product.id)?.alt;
  return altText || product.title;
}

function buildPlaceholderImage(title: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" role="img" aria-label="${escapeHtml(title)} placeholder image">
  <rect width="600" height="600" fill="#f3efe8" />
  <circle cx="465" cy="120" r="70" fill="#d8c7ad" opacity="0.85" />
  <path d="M95 425c75-120 150-120 225 0 40-62 88-92 145-92 55 0 100 31 135 92v80H95z" fill="#9caf88" opacity="0.85" />
  <path d="M130 180c65-70 155-70 220 0-65 70-155 70-220 0z" fill="#6f8f62" opacity="0.9" />
  <text x="300" y="545" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" fill="#5f533f">Image coming soon</text>
</svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
