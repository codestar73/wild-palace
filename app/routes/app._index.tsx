import type { LoaderFunctionArgs } from "@remix-run/node";
import { Link, useLoaderData } from "@remix-run/react";
import { Badge, BlockStack, Card, InlineStack, Layout, Page, Text } from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import prisma from "../db.server";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const [keywords, plps] = await Promise.all([
    prisma.keywordCandidate.findMany({ where: { shop: session.shop }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.plpPage.findMany({ where: { shop: session.shop }, orderBy: { updatedAt: "desc" }, take: 10 }),
  ]);

  return { keywords, plps };
};

export default function Index() {
  const { keywords, plps } = useLoaderData<typeof loader>();

  return (
    <Page>
      <TitleBar title="Wild Palace SEO PLPs" />
      <BlockStack gap="500">
        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="300">
                <Text as="h2" variant="headingMd">Dashboard</Text>
                <Text as="p" variant="bodyMd">
                  Generate localized, schema-validated Shopify PLPs from keyword intent and product matches.
                </Text>
                <InlineStack gap="400">
                  <Text as="p">Keyword candidates: {keywords.length}</Text>
                  <Text as="p">PLPs: {plps.length}</Text>
                  <Link to="/app/keywords">Import keywords</Link>
                </InlineStack>
              </BlockStack>
            </Card>
          </Layout.Section>
          <Layout.Section>
            <Card>
              <BlockStack gap="300">
                <Text as="h2" variant="headingMd">Recent PLPs</Text>
                {plps.length === 0 ? (
                  <Text as="p">No PLPs yet. Import keywords to start.</Text>
                ) : (
                  plps.map((plp) => (
                    <InlineStack key={plp.id} align="space-between">
                      <Link to={`/app/plps/${plp.id}`}>{plp.primaryKeyword}</Link>
                      <Badge>{plp.status}</Badge>
                    </InlineStack>
                  ))
                )}
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}
