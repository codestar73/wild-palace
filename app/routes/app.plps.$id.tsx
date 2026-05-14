import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { redirect } from "@remix-run/node";
import { Form, useLoaderData } from "@remix-run/react";
import {
  Badge,
  BlockStack,
  Button,
  Card,
  Layout,
  Page,
  Text,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import prisma from "../db.server";
import { authenticate } from "../shopify.server";
import { parseGeneratedContent } from "../services/generation/plpGenerator.server";
import { isTooSimilar } from "../services/matching/similarity.server";
import { publishPlpPage } from "../services/shopify/publishing.server";
import { fetchCatalogProducts } from "../services/shopify/products.server";
import type { ParsedIntent } from "../services/types.server";

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const plp = await prisma.plpPage.findFirst({
    where: { id: params.id, shop: session.shop },
  });
  if (!plp) throw new Response("PLP not found", { status: 404 });
  const canonicalPlp = plp.canonicalPlpId
    ? await prisma.plpPage.findUnique({ where: { id: plp.canonicalPlpId } })
    : null;
  const productIds = JSON.parse(plp.productIdsJson) as string[];
  const catalogProducts = await fetchCatalogProducts(admin);
  const productsById = new Map(
    catalogProducts.map((product) => [product.id, product]),
  );
  const products = productIds.flatMap((productId) => {
    const product = productsById.get(productId);
    return product ? [product] : [];
  });

  return {
    plp,
    canonicalPlp,
    content: parseGeneratedContent(plp.contentJson),
    products,
    shopDomain: session.shop,
  };
};

export const action = async ({ request, params }: ActionFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const plp = await prisma.plpPage.findFirst({
    where: { id: params.id, shop: session.shop },
  });
  if (!plp) throw new Response("PLP not found", { status: 404 });
  if (plp.status === "blocked_duplicate")
    throw new Response("Blocked duplicate PLPs cannot be published", {
      status: 400,
    });

  const content = parseGeneratedContent(plp.contentJson);
  if (!content) throw new Response("PLP content is missing", { status: 400 });
  const seo = plp.seoJson ? JSON.parse(plp.seoJson) : null;
  if (!seo) throw new Response("SEO payload is missing", { status: 400 });

  const intent = JSON.parse(plp.intentJson) as ParsedIntent;
  const published = await prisma.plpPage.findMany({
    where: { shop: session.shop, status: "published", NOT: { id: plp.id } },
    select: { id: true, intentJson: true },
  });
  const duplicate = published.find((existing) =>
    isTooSimilar(intent, JSON.parse(existing.intentJson) as ParsedIntent),
  );
  if (duplicate) {
    await prisma.plpPage.update({
      where: { id: plp.id },
      data: {
        status: "blocked_duplicate",
        canonicalPlpId: duplicate.id,
        noindex: true,
      },
    });
    return redirect(`/app/plps/${plp.id}`);
  }

  const productIds = JSON.parse(plp.productIdsJson) as string[];
  const catalogProducts = await fetchCatalogProducts(admin);
  const productsById = new Map(
    catalogProducts.map((product) => [product.id, product]),
  );
  const products = productIds.flatMap((productId) => {
    const product = productsById.get(productId);
    return product ? [product] : [];
  });
  if (products.length === 0)
    throw new Response("No matched products found for this PLP", {
      status: 400,
    });

  const pageId = await publishPlpPage({
    admin,
    title: content.h1,
    slug: plp.slug,
    content,
    seo: { ...seo, noindex: false },
    products,
  });

  await prisma.plpPage.update({
    where: { id: plp.id },
    data: { status: "published", shopifyPageId: pageId, noindex: false },
  });

  return redirect(`/app/plps/${plp.id}`);
};

export default function PlpDetail() {
  const { plp, canonicalPlp, content, products, shopDomain } =
    useLoaderData<typeof loader>();

  return (
    <Page>
      <TitleBar title={plp.primaryKeyword} />
      <Layout>
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text as="h2" variant="headingMd">
                {plp.primaryKeyword}
              </Text>
              <Badge size="medium">{plp.status}</Badge>
              <Text as="p">
                Slug:{" "}
                {plp.status === "published" ? (
                  <a
                    href={`https://${shopDomain}/pages/${plp.slug}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    /pages/{plp.slug}
                  </a>
                ) : (
                  `/pages/${plp.slug}`
                )}
              </Text>
              <Text as="p">Products: {plp.productCount}</Text>
              <Text as="p">Noindex: {plp.noindex ? "yes" : "no"}</Text>
              {canonicalPlp ? (
                <Text as="p" tone="critical">
                  Blocked as too similar to canonical page:{" "}
                  {canonicalPlp.primaryKeyword}
                </Text>
              ) : null}
              {plp.status === "ready" && content ? (
                <Form method="post">
                  <Button submit variant="primary">
                    Publish to Shopify Page
                  </Button>
                </Form>
              ) : null}
            </BlockStack>
          </Card>
        </Layout.Section>
        <Layout.Section>
          <Card>
            <BlockStack gap="300">
              <Text as="h2" variant="headingMd">
                Generated content
              </Text>
              {content ? (
                <>
                  <Text as="h1" variant="headingLg">
                    {content.h1}
                  </Text>
                  <Text as="p">{content.intro}</Text>
                  {products.length > 0 ? (
                    <BlockStack gap="200">
                      <Text as="h3" variant="headingMd">
                        Matched products
                      </Text>
                      <ul
                        style={{
                          display: "grid",
                          gridTemplateColumns:
                            "repeat(auto-fit, minmax(180px, 1fr))",
                          gap: 16,
                          padding: 0,
                          margin: 0,
                        }}
                      >
                        {products.map((product) => (
                          <li key={product.id} style={{ listStyle: "none" }}>
                            {product.imageUrl ? (
                              <img
                                src={product.imageUrl}
                                alt={product.title}
                                style={{
                                  width: "100%",
                                  aspectRatio: "1 / 1",
                                  objectFit: "cover",
                                  borderRadius: 8,
                                }}
                              />
                            ) : (
                              <div
                                style={{
                                  width: "100%",
                                  aspectRatio: "1 / 1",
                                  borderRadius: 8,
                                  background: "#f3efe8",
                                  display: "grid",
                                  placeItems: "center",
                                  color: "#5f533f",
                                }}
                              >
                                Image coming soon
                              </div>
                            )}
                            <Text as="p" fontWeight="semibold">
                              {product.title}
                            </Text>
                            {product.price ? (
                              <Text as="p" tone="subdued">
                                {product.currencyCode} {product.price}
                              </Text>
                            ) : null}
                            <a
                              href={
                                product.previewUrl ||
                                `https://${shopDomain}/products/${product.handle}`
                              }
                              target="_blank"
                              rel="noreferrer"
                            >
                              View product
                            </a>
                          </li>
                        ))}
                      </ul>
                    </BlockStack>
                  ) : (
                    <Text as="p" tone="critical">
                      No matched products found in the current Shopify catalog.
                    </Text>
                  )}
                  {(content.sections ?? []).map((section) => (
                    <BlockStack key={section.heading} gap="100">
                      <Text as="h3" variant="headingMd">
                        {section.heading}
                      </Text>
                      <Text as="p">{section.body}</Text>
                    </BlockStack>
                  ))}
                </>
              ) : (
                <Text as="p">No content generated yet.</Text>
              )}
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
