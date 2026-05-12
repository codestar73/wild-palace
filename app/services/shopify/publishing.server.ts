import type { AdminApiContext } from "@shopify/shopify-app-remix/server";
import type { GeneratedPlpContent } from "../types.server";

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
}: {
  admin: AdminApiContext;
  title: string;
  slug: string;
  content: GeneratedPlpContent;
  seo: SeoPayload;
}): Promise<string> {
  const html = renderPlpHtml(content, seo);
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

function renderPlpHtml(content: GeneratedPlpContent, seo: SeoPayload): string {
  const sections = content.sections
    .map((section) => `<section><h2>${escapeHtml(section.heading)}</h2><p>${escapeHtml(section.body)}</p></section>`)
    .join("\n");
  const faqs = content.faq
    .map((item) => `<h3>${escapeHtml(item.question)}</h3><p>${escapeHtml(item.answer)}</p>`)
    .join("\n");
  const links = (content.internal_links ?? [])
    .map((link) => `<li><a href="/pages/${escapeHtml(link.slug)}">${escapeHtml(link.anchor)}</a></li>`)
    .join("\n");
  const altText = content.image_alt_text
    .map((item) => `<li><strong>${escapeHtml(item.productId)}</strong>: ${escapeHtml(item.alt)}</li>`)
    .join("\n");
  const hreflang = seo.hreflang
    .map((link) => `<link rel="alternate" hreflang="${escapeHtml(link.locale)}" href="${escapeHtml(link.url)}" />`)
    .join("\n");

  return `<article data-generated-by="wild-palace-seo-plp">
<link rel="canonical" href="${escapeHtml(seo.canonical)}" />
${hreflang}
${seo.noindex ? `<meta name="robots" content="noindex,nofollow" />` : ""}
<script type="application/ld+json">${escapeHtml(JSON.stringify(seo.jsonLd))}</script>
<h1>${escapeHtml(content.h1)}</h1>
<p>${escapeHtml(content.intro)}</p>
${sections}
<section><h2>Frequently asked questions</h2>${faqs}</section>
${altText ? `<section><h2>Intent-aware product image alt text</h2><ul>${altText}</ul></section>` : ""}
${links ? `<section><h2>Related wallpaper guides</h2><ul>${links}</ul></section>` : ""}
</article>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
