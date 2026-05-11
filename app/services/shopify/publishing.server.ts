import type { AdminApiContext } from "@shopify/shopify-app-remix/server";
import type { GeneratedPlpContent } from "../types.server";

export async function publishPlpPage({
  admin,
  title,
  slug,
  content,
}: {
  admin: AdminApiContext;
  title: string;
  slug: string;
  content: GeneratedPlpContent;
}): Promise<string> {
  const html = renderPlpHtml(content);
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

function renderPlpHtml(content: GeneratedPlpContent): string {
  const sections = content.sections
    .map((section) => `<section><h2>${escapeHtml(section.heading)}</h2><p>${escapeHtml(section.body)}</p></section>`)
    .join("\n");
  const faqs = content.faq
    .map((item) => `<h3>${escapeHtml(item.question)}</h3><p>${escapeHtml(item.answer)}</p>`)
    .join("\n");
  const links = (content.internal_links ?? [])
    .map((link) => `<li><a href="/pages/${escapeHtml(link.slug)}">${escapeHtml(link.anchor)}</a></li>`)
    .join("\n");

  return `<article>
<h1>${escapeHtml(content.h1)}</h1>
<p>${escapeHtml(content.intro)}</p>
${sections}
<section><h2>Frequently asked questions</h2>${faqs}</section>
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
