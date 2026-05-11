import type { CatalogProduct, GeneratedPlpContent, LocaleConfig, ParsedIntent } from "../types.server";

export function buildSlug(intent: ParsedIntent): string {
  return intent.primaryKeyword
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function buildSeoJson({
  content,
  products,
  locale,
  slug,
}: {
  content: GeneratedPlpContent;
  products: CatalogProduct[];
  locale: LocaleConfig;
  slug: string;
}) {
  const url = `${locale.urlPrefix}/${slug}`;

  return {
    canonical: url,
    hreflang: [{ locale: locale.locale, url }],
    noindex: false,
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CollectionPage",
          name: content.h1,
          description: content.intro,
          inLanguage: locale.locale,
        },
        {
          "@type": "ItemList",
          itemListElement: products.map((product, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: `/products/${product.handle}`,
            name: product.title,
          })),
        },
        {
          "@type": "FAQPage",
          mainEntity: content.faq.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.answer,
            },
          })),
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "/" },
            { "@type": "ListItem", position: 2, name: content.h1, item: url },
          ],
        },
      ],
    },
  };
}
