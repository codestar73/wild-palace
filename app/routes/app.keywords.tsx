import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { Form, useActionData, useLoaderData } from "@remix-run/react";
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
      <BlockStack gap="500">
        <Card>
          <InlineStack align="space-between" blockAlign="center" gap="400">
            <BlockStack gap="100">
              <Text as="h1" variant="headingLg">Keyword manager</Text>
              <Text as="p" tone="subdued">Import, parse, cluster, and review keyword ideas before they enter the PLP generation pipeline.</Text>
            </BlockStack>
            <Button url="/app/settings">Generation settings</Button>
          </InlineStack>
        </Card>
        <Layout>
          <Layout.Section>
            <Card>
              <Form method="post">
                <BlockStack gap="400">
                  <Text as="h2" variant="headingMd">Import keywords</Text>
                  <Select
                    label="Target locale"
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
                    label="Keyword list"
                    name="keywords"
                    value={keywordText}
                    onChange={setKeywordText}
                    multiline={7}
                    autoComplete="off"
                    placeholder="botanical wallpaper living room\npeel and stick wallpaper for renters\nsustainable midnight blue wallpaper kids room"
                    helpText="Paste one keyword per line, comma-separated, or use auto-discovery to mine catalogue titles, tags, and collections."
                  />
                  <InlineStack gap="300">
                    <Button submit variant="primary" name="mode" value="manual">Parse pasted keywords</Button>
                    <Button submit name="mode" value="auto">Auto-discover from catalogue</Button>
                  </InlineStack>
                  {actionData ? (
                    <div style={{ padding: 12, borderRadius: 8, background: "#f6f6f7" }}>
                      <Text as="p">Imported {actionData.imported}; skipped {actionData.skipped} existing clusters.</Text>
                    </div>
                  ) : null}
                </BlockStack>
              </Form>
            </Card>
          </Layout.Section>
          <Layout.Section variant="oneThird">
            <Card>
              <BlockStack gap="300">
                <Text as="h2" variant="headingMd">Quality gates</Text>
                <Text as="p" tone="subdued">Candidates are clustered by locale and intent so adjacent keywords do not create competing pages.</Text>
                <Text as="p" tone="subdued">Product preview enforces the 6-product minimum before draft generation.</Text>
                <Text as="p" tone="subdued">Below-threshold keywords stay in review and should not be published.</Text>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>

        <Card>
          <BlockStack gap="300">
            <InlineStack align="space-between" blockAlign="center">
              <Text as="h2" variant="headingMd">Candidates</Text>
              <Text as="p" tone="subdued">{keywords.length} most recent</Text>
            </InlineStack>
            {keywords.length === 0 ? (
              <div style={{ padding: 24, border: "1px dashed #c9cccf", borderRadius: 12 }}>
                <Text as="p" tone="subdued">No candidates yet. Import keywords above to start the pipeline.</Text>
              </div>
            ) : (
              <BlockStack gap="200">
                {keywords.map((candidate) => {
                  const intent = JSON.parse(candidate.intentJson) as Record<string, string>;
                  return (
                    <div key={candidate.id} style={{ border: "1px solid #e3e3e3", borderRadius: 12, padding: 16 }}>
                      <InlineStack align="space-between" blockAlign="start" gap="400">
                        <BlockStack gap="200">
                          <Text as="p" fontWeight="semibold">{candidate.keyword}</Text>
                          <InlineStack gap="200">
                            <Badge>{candidate.locale}</Badge>
                            <Badge>{candidate.plps[0]?.status ?? candidate.status}</Badge>
                            <Badge>{candidate.matchedCount} matches</Badge>
                          </InlineStack>
                          <InlineStack gap="200">
                            {Object.entries(intent).filter(([key]) => key !== "primaryKeyword" && key !== "locale").map(([key, value]) => (
                              <span key={key} style={{ border: "1px solid #d9d9d9", borderRadius: 999, padding: "3px 8px", fontSize: 12 }}>{key}: {value}</span>
                            ))}
                          </InlineStack>
                          <Text as="p" tone="subdued">Cluster: {candidate.clusterKey || "unclustered"}</Text>
                        </BlockStack>
                        {candidate.plps[0] ? (
                          <Button url={`/app/plps/${candidate.plps[0].id}`}>View PLP</Button>
                        ) : (
                          <Button url={`/app/plps/new?keywordId=${candidate.id}`} variant="primary">Preview matches</Button>
                        )}
                      </InlineStack>
                    </div>
                  );
                })}
              </BlockStack>
            )}
          </BlockStack>
        </Card>
      </BlockStack>
    </Page>
  );
}
