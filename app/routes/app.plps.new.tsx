import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { redirect } from "@remix-run/node";
import { Form, useLoaderData } from "@remix-run/react";
import { Badge, BlockStack, Button, Card, Checkbox, Layout, Page, Text } from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { useState } from "react";
import prisma from "../db.server";
import { authenticate } from "../shopify.server";
import { generatePlpDraft } from "../services/generation/plpGenerator.server";
import { buildSlug } from "../services/generation/seoBuilder.server";
import { matchProducts, isPublishableMatch } from "../services/matching/productMatcher.server";
import { fetchCatalogProducts } from "../services/shopify/products.server";
import type { ParsedIntent } from "../services/types.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const url = new URL(request.url);
  const keywordId = url.searchParams.get("keywordId");
  if (!keywordId) throw new Response("keywordId is required", { status: 400 });

  const keyword = await prisma.keywordCandidate.findFirst({ where: { id: keywordId, shop: session.shop } });
  if (!keyword) throw new Response("Keyword not found", { status: 404 });

  const intent = JSON.parse(keyword.intentJson) as ParsedIntent;
  const existingPlp = await prisma.plpPage.findFirst({
    where: {
      shop: session.shop,
      locale: intent.locale,
      OR: [
        { keywordCandidateId: keyword.id },
        { slug: buildSlug(intent) },
      ],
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
  const keyword = await prisma.keywordCandidate.findFirst({ where: { id: keywordId, shop: session.shop } });
  if (!keyword) throw new Response("Keyword not found", { status: 404 });

  const intent = JSON.parse(keyword.intentJson) as ParsedIntent;
  const existingPlp = await prisma.plpPage.findFirst({
    where: {
      shop: session.shop,
      locale: intent.locale,
      OR: [
        { keywordCandidateId: keyword.id },
        { slug: buildSlug(intent) },
      ],
    },
    select: { id: true },
  });
  if (existingPlp) return redirect(`/app/plps/${existingPlp.id}`);

  const products = await fetchCatalogProducts(admin);
  const matches = await matchProducts(intent, products);
  const selectedIds = formData.getAll("productId").map(String);
  const selectedProducts = matches
    .filter((match) => selectedIds.length === 0 || selectedIds.includes(match.product.id))
    .slice(0, 12)
    .map((match) => match.product);

  if (selectedProducts.length < 6) {
    await prisma.keywordCandidate.update({ where: { id: keyword.id }, data: { status: "needs_review", matchedCount: selectedProducts.length } });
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
  const { keyword, intent, matches, publishable } = useLoaderData<typeof loader>();
  const [selectedProductIds, setSelectedProductIds] = useState(() => matches.map((match) => match.product.id));

  const toggleProduct = (productId: string, checked: boolean) => {
    setSelectedProductIds((current) => checked
      ? [...new Set([...current, productId])]
      : current.filter((id) => id !== productId));
  };

  return (
    <Page>
      <TitleBar title="Product match preview" />
      <Layout>
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text as="h2" variant="headingMd">{keyword.keyword}</Text>
              <Text as="p">Parsed intent: {JSON.stringify(intent)}</Text>
              <Badge>{publishable ? "ready" : "needs_review"}</Badge>
              {!publishable ? (
                <Text as="p" tone="critical">This keyword matched fewer than 6 products, so it will stay noindex and needs merchant review.</Text>
              ) : null}
              <Form method="post">
                <input type="hidden" name="keywordId" value={keyword.id} />
                <BlockStack gap="300">
                  <Text as="h2" variant="headingMd">Manual product adjustment</Text>
                  {matches.map((match) => (
                    <Checkbox
                      key={match.product.id}
                      label={`${match.product.title} — score ${match.score} — ${match.reasons.join(", ") || "catalog match"}`}
                      name="productId"
                      value={match.product.id}
                      checked={selectedProductIds.includes(match.product.id)}
                      onChange={(checked) => toggleProduct(match.product.id, checked)}
                    />
                  ))}
                  <Text as="p" tone={selectedProductIds.length < 6 ? "critical" : "subdued"}>
                    Selected products: {selectedProductIds.length}. At least 6 are required.
                  </Text>
                  <Button submit variant="primary" disabled={!publishable || selectedProductIds.length < 6}>Generate PLP draft from selected products</Button>
                </BlockStack>
              </Form>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
