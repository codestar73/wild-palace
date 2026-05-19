import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { Form, Link, useActionData, useLoaderData } from "@remix-run/react";
import { Badge, BlockStack, Button, Card, InlineStack, Layout, Page, Select, Text, TextField } from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { useState } from "react";
import prisma from "../db.server";
import { authenticate } from "../shopify.server";
import { discoverKeywordOpportunities } from "../services/keywords/discovery.server";
import { buildClusterKey, parseIntent } from "../services/keywords/intentParser.server";
import { fetchCatalogProducts } from "../services/shopify/products.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const keywords = await prisma.keywordCandidate.findMany({
    where: { shop: session.shop },
    include: {
      plps: {
        select: { id: true, status: true },
        orderBy: { updatedAt: "desc" },
        take: 1,
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return { keywords };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const mode = String(formData.get("mode") ?? "manual");
  const locale = String(formData.get("locale") ?? "en-us");
  const rawKeywords = mode === "auto"
    ? discoverKeywordOpportunities(await fetchCatalogProducts(admin)).join("\n")
    : String(formData.get("keywords") ?? "");
  const keywords = rawKeywords
    .split(/[\n,]/)
    .map((keyword) => keyword.trim())
    .filter(Boolean);

  let imported = 0;
  let skipped = 0;

  for (const keyword of keywords) {
    const intent = parseIntent(keyword, locale);
    const existing = await prisma.keywordCandidate.findFirst({
      where: { shop: session.shop, clusterKey: buildClusterKey(intent), locale },
    });
    if (existing) {
      skipped += 1;
      continue;
    }

    await prisma.keywordCandidate.create({
      data: {
        shop: session.shop,
        keyword,
        locale,
        intentJson: JSON.stringify(intent),
        clusterKey: buildClusterKey(intent),
      },
    });
    imported += 1;
  }

  return { imported, skipped, mode };
};

export default function Keywords() {
  const { keywords } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const [locale, setLocale] = useState("en-us");
  const [keywordText, setKeywordText] = useState("");

  return (
    <Page>
      <TitleBar title="Keyword manager" />
      <Layout>
        <Layout.Section>
          <Card>
            <Form method="post">
              <BlockStack gap="400">
                <Text as="h2" variant="headingMd">Import keywords</Text>
                <Select
                  label="Locale"
                  name="locale"
                  value={locale}
                  onChange={setLocale}
                  options={[
                    { label: "English — US", value: "en-us" },
                    { label: "English — Australia", value: "en-au" },
                    { label: "German — Germany", value: "de-de" },
                  ]}
                />
                <TextField
                  label="Keywords"
                  name="keywords"
                  value={keywordText}
                  onChange={setKeywordText}
                  multiline={6}
                  autoComplete="off"
                  helpText="Paste one keyword per line, comma-separated, or use auto-discovery below. CSV-style paste is accepted because the parser splits commas and new lines."
                />
                <InlineStack gap="300">
                  <Button submit variant="primary" name="mode" value="manual">Parse pasted keywords</Button>
                  <Button submit name="mode" value="auto">Auto-discover from catalogue</Button>
                </InlineStack>
                {actionData ? <Text as="p">Imported {actionData.imported}; skipped {actionData.skipped} existing clusters.</Text> : null}
              </BlockStack>
            </Form>
          </Card>
        </Layout.Section>
        <Layout.Section>
          <Card>
            <BlockStack gap="300">
              <Text as="h2" variant="headingMd">Candidates</Text>
              {keywords.map((candidate) => (
                <InlineStack key={candidate.id} align="space-between">
                  <BlockStack gap="100">
                    <Text as="p" fontWeight="semibold">{candidate.keyword}</Text>
                    <Text as="p" tone="subdued">{candidate.clusterKey || "unclustered"}</Text>
                    <Text as="p" tone="subdued">Intent: {candidate.intentJson}</Text>
                  </BlockStack>
                  <InlineStack gap="300">
                    <Badge>{candidate.plps[0]?.status ?? candidate.status}</Badge>
                    {candidate.plps[0] ? (
                      <Link to={`/app/plps/${candidate.plps[0].id}`}>View existing PLP</Link>
                    ) : (
                      <Link to={`/app/plps/new?keywordId=${candidate.id}`}>Preview matches</Link>
                    )}
                  </InlineStack>
                </InlineStack>
              ))}
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
