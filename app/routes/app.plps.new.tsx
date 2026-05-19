import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { redirect } from "@remix-run/node";
import { Form, useLoaderData } from "@remix-run/react";
import {
  Badge,
  BlockStack,
  Button,
  Card,
  Checkbox,
  InlineStack,
  Layout,
  Page,
  Text,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { useState } from "react";
import prisma from "../db.server";
import { authenticate } from "../shopify.server";
import { generatePlpDraft } from "../services/generation/plpGenerator.server";
import { buildSlug } from "../services/generation/seoBuilder.server";
import {
  matchProducts,
  isPublishableMatch,
} from "../services/matching/productMatcher.server";
import { fetchCatalogProducts } from "../services/shopify/products.server";
import type { ParsedIntent } from "../services/types.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const url = new URL(request.url);
  const keywordId = url.searchParams.get("keywordId");
  if (!keywordId) throw new Response("keywordId is required", { status: 400 });

  const keyword = await prisma.keywordCandidate.findFirst({
    where: { id: keywordId, shop: session.shop },
  });
  if (!keyword) throw new Response("Keyword not found", { status: 404 });

  const intent = JSON.parse(keyword.intentJson) as ParsedIntent;
  const existingPlp = await prisma.plpPage.findFirst({
    where: {
      shop: session.shop,
      locale: intent.locale,
      OR: [{ keywordCandidateId: keyword.id }, { slug: buildSlug(intent) }],
    },
    select: { id: true },
  });
  if (existingPlp) return redirect(`/app/plps/${existingPlp.id}`);

  const products = await fetchCatalogProducts(admin);
  const matches = await matchProducts(intent, products);

  await prisma.keywordCandidate.update({
    where: { id: keyword.id },
    data: {
      matchedCount: matches.length,
      status: isPublishableMatch(matches) ? "ready" : "needs_review",
    },
  });

  return {
    keyword,
    intent,
    matches: matches.slice(0, 12).map((match) => ({
      product: match.product,
      score: match.score,
      reasons: match.reasons,
    })),
    publishable: isPublishableMatch(matches),
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const keywordId = String(formData.get("keywordId") ?? "");
  const keyword = await prisma.keywordCandidate.findFirst({
    where: { id: keywordId, shop: session.shop },
  });
  if (!keyword) throw new Response("Keyword not found", { status: 404 });

  const intent = JSON.parse(keyword.intentJson) as ParsedIntent;
  const existingPlp = await prisma.plpPage.findFirst({
    where: {
      shop: session.shop,
      locale: intent.locale,
      OR: [{ keywordCandidateId: keyword.id }, { slug: buildSlug(intent) }],
    },
    select: { id: true },
  });
  if (existingPlp) return redirect(`/app/plps/${existingPlp.id}`);

  const products = await fetchCatalogProducts(admin);
  const matches = await matchProducts(intent, products);
  const selectedIds = formData.getAll("productId").map(String);
  const selectedProducts = matches
    .filter(
      (match) =>
        selectedIds.length === 0 || selectedIds.includes(match.product.id),
    )
    .slice(0, 12)
    .map((match) => match.product);

  if (selectedProducts.length < 6) {
    await prisma.keywordCandidate.update({
      where: { id: keyword.id },
      data: { status: "needs_review", matchedCount: selectedProducts.length },
    });
    return redirect("/app/keywords");
  }

  const plp = await generatePlpDraft({
    shop: session.shop,
    keywordCandidateId: keyword.id,
    intent,
    products: selectedProducts,
    pageTypeId: intent.room ? "style-room" : "use-case",
  });

  return redirect(`/app/plps/${plp.id}`);
};

export default function NewPlp() {
  const { keyword, intent, matches, publishable } =
    useLoaderData<typeof loader>();
  const [selectedProductIds, setSelectedProductIds] = useState(() =>
    matches.map((match) => match.product.id),
  );

  const toggleProduct = (productId: string, checked: boolean) => {
    setSelectedProductIds((current) =>
      checked
        ? [...new Set([...current, productId])]
        : current.filter((id) => id !== productId),
    );
  };

  return (
    <Page>
      <TitleBar title="Product match preview" />
      <BlockStack gap="500">
        <Card>
          <InlineStack align="space-between" blockAlign="start" gap="400">
            <BlockStack gap="200">
              <Text as="h1" variant="headingLg">
                {keyword.keyword}
              </Text>
              <InlineStack gap="200">
                <Badge>{intent.locale}</Badge>
                <Badge>{publishable ? "Ready" : "Needs review"}</Badge>
                <Badge>{`${matches.length} visible matches`}</Badge>
              </InlineStack>
              <Text as="p" tone="subdued">
                Review the parsed intent and manually adjust products before
                creating a schema-validated PLP draft.
              </Text>
            </BlockStack>
            <Button url="/app/keywords">Back to keywords</Button>
          </InlineStack>
        </Card>

        <Layout>
          <Layout.Section variant="oneThird">
            <Card>
              <BlockStack gap="300">
                <Text as="h2" variant="headingMd">
                  Parsed intent
                </Text>
                <IntentRow label="Keyword" value={intent.primaryKeyword} />
                <IntentRow label="Style" value={intent.style} />
                <IntentRow label="Room" value={intent.room} />
                <IntentRow label="Colour" value={intent.color} />
                <IntentRow label="Attribute" value={intent.attribute} />
                <IntentRow label="Use case" value={intent.useCase} />
                <IntentRow label="Audience" value={intent.audience} />
                {!publishable ? (
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      background: "#fff4f4",
                    }}
                  >
                    <Text as="p" tone="critical">
                      Fewer than 6 products matched. Keep this keyword in review
                      or broaden/fix the intent before generation.
                    </Text>
                  </div>
                ) : null}
              </BlockStack>
            </Card>
          </Layout.Section>
          <Layout.Section>
            <Card>
              <Form method="post">
                <input type="hidden" name="keywordId" value={keyword.id} />
                <BlockStack gap="400">
                  <InlineStack align="space-between" blockAlign="center">
                    <BlockStack gap="100">
                      <Text as="h2" variant="headingMd">
                        Manual product adjustment
                      </Text>
                      <Text as="p" tone="subdued">
                        Selected products: {selectedProductIds.length}. At least
                        6 are required to generate a publishable draft.
                      </Text>
                    </BlockStack>
                    <Button
                      submit
                      variant="primary"
                      disabled={!publishable || selectedProductIds.length < 6}
                    >
                      Generate PLP draft
                    </Button>
                  </InlineStack>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(240px, 1fr))",
                      gap: 16,
                    }}
                  >
                    {matches.map((match) => (
                      <div
                        key={match.product.id}
                        style={{
                          border: selectedProductIds.includes(match.product.id)
                            ? "2px solid #222"
                            : "1px solid #e3e3e3",
                          borderRadius: 12,
                          padding: 12,
                        }}
                      >
                        <BlockStack gap="200">
                          {match.product.imageUrl ? (
                            <img
                              src={match.product.imageUrl}
                              alt={match.product.title}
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
                                display: "grid",
                                placeItems: "center",
                                borderRadius: 8,
                                background: "#f3efe8",
                              }}
                            >
                              Image coming soon
                            </div>
                          )}
                          <Checkbox
                            label={match.product.title}
                            name="productId"
                            value={match.product.id}
                            checked={selectedProductIds.includes(
                              match.product.id,
                            )}
                            onChange={(checked) =>
                              toggleProduct(match.product.id, checked)
                            }
                          />
                          <InlineStack gap="200">
                            <Badge>{`Score ${match.score}`}</Badge>
                          </InlineStack>
                          <Text as="p" tone="subdued">
                            {match.reasons.join(", ") || "catalog match"}
                          </Text>
                        </BlockStack>
                      </div>
                    ))}
                  </div>
                </BlockStack>
              </Form>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}

function IntentRow({ label, value }: { label: string; value?: string }) {
  return (
    <InlineStack align="space-between" gap="300">
      <Text as="span" tone="subdued">
        {label}
      </Text>
      <Text as="span" fontWeight="semibold">
        {value || "—"}
      </Text>
    </InlineStack>
  );
}
