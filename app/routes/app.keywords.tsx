import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { Form, Link, useActionData, useLoaderData } from "@remix-run/react";
import { Badge, BlockStack, Button, Card, InlineStack, Layout, Page, Select, Text, TextField } from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import prisma from "../db.server";
import { authenticate } from "../shopify.server";
import { buildClusterKey, parseIntent } from "../services/keywords/intentParser.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const keywords = await prisma.keywordCandidate.findMany({
    where: { shop: session.shop },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return { keywords };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const formData = await request.formData();
  const rawKeywords = String(formData.get("keywords") ?? "");
  const locale = String(formData.get("locale") ?? "en-us");
  const keywords = rawKeywords
    .split(/[\n,]/)
    .map((keyword) => keyword.trim())
    .filter(Boolean);

  for (const keyword of keywords) {
    const intent = parseIntent(keyword, locale);
    await prisma.keywordCandidate.create({
      data: {
        shop: session.shop,
        keyword,
        locale,
        intentJson: JSON.stringify(intent),
        clusterKey: buildClusterKey(intent),
      },
    });
  }

  return { imported: keywords.length };
};

export default function Keywords() {
  const { keywords } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();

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
                  options={[
                    { label: "English — US", value: "en-us" },
                    { label: "English — Australia", value: "en-au" },
                    { label: "German — Germany", value: "de-de" },
                  ]}
                />
                <TextField
                  label="Keywords"
                  name="keywords"
                  multiline={6}
                  autoComplete="off"
                  helpText="Paste one keyword per line, or comma-separated."
                />
                <Button submit variant="primary">Parse intent</Button>
                {actionData ? <Text as="p">Imported {actionData.imported} keyword candidates.</Text> : null}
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
                  </BlockStack>
                  <InlineStack gap="300">
                    <Badge>{candidate.status}</Badge>
                    <Link to={`/app/plps/new?keywordId=${candidate.id}`}>Generate</Link>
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
