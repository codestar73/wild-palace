import type { LoaderFunctionArgs } from "@remix-run/node";
import { Link, useLoaderData } from "@remix-run/react";
import { Badge, BlockStack, Button, Card, InlineStack, Layout, Page, Text } from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import prisma from "../db.server";
import { authenticate } from "../shopify.server";

const STATUS_COPY: Record<string, string> = {
  draft: "Draft",
  ready: "Ready",
  published: "Published",
  needs_review: "Needs review",
  blocked_duplicate: "Duplicate",
  failed: "Failed",
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const [keywords, plps, keywordCounts, plpCounts] = await Promise.all([
    prisma.keywordCandidate.findMany({ where: { shop: session.shop }, orderBy: { createdAt: "desc" }, take: 8 }),
    prisma.plpPage.findMany({ where: { shop: session.shop }, orderBy: { updatedAt: "desc" }, take: 8 }),
    prisma.keywordCandidate.groupBy({ by: ["status"], where: { shop: session.shop }, _count: { _all: true } }),
    prisma.plpPage.groupBy({ by: ["status"], where: { shop: session.shop }, _count: { _all: true } }),
  ]);

  return {
    keywords,
    plps,
    keywordCounts: countByStatus(keywordCounts),
    plpCounts: countByStatus(plpCounts),
  };
};

function countByStatus(rows: Array<{ status: string; _count: { _all: number } }>) {
  return rows.reduce<Record<string, number>>((counts, row) => {
    counts[row.status] = row._count._all;
    return counts;
  }, {});
}

export default function Index() {
  const { plps, keywordCounts, plpCounts } = useLoaderData<typeof loader>();
  const readyCount = (keywordCounts.ready ?? 0) + (plpCounts.ready ?? 0);
  const reviewCount = (keywordCounts.needs_review ?? 0) + (plpCounts.needs_review ?? 0) + (plpCounts.blocked_duplicate ?? 0);
  const publishedCount = plpCounts.published ?? 0;

  return (
    <Page>
      <TitleBar title="Wild Palace SEO PLPs" />
      <BlockStack gap="500">
        <Card>
          <BlockStack gap="300">
            <InlineStack align="space-between" blockAlign="center" gap="400">
              <BlockStack gap="100">
                <Text as="h1" variant="headingLg">Programmatic SEO command center</Text>
                <Text as="p" tone="subdued">Turn keyword intent into localized Shopify PLPs with product matching, schema, AI content, and merchant review gates.</Text>
              </BlockStack>
              <InlineStack gap="300">
                <Button url="/app/keywords" variant="primary">Import keywords</Button>
                <Button url="/app/settings">Settings</Button>
              </InlineStack>
            </InlineStack>
          </BlockStack>
        </Card>

        <Layout>
          <Layout.Section variant="oneThird">
            <MetricCard label="Published PLPs" value={publishedCount} helpText="Live pages that can be indexed" />
          </Layout.Section>
          <Layout.Section variant="oneThird">
            <MetricCard label="Ready to publish" value={readyCount} helpText="Generated drafts awaiting approval" />
          </Layout.Section>
          <Layout.Section variant="oneThird">
            <MetricCard label="Needs review" value={reviewCount} helpText="Low-match or duplicate candidates" />
          </Layout.Section>
        </Layout>

        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="300">
                <InlineStack align="space-between" blockAlign="center">
                  <Text as="h2" variant="headingMd">Recent PLPs</Text>
                  <Link to="/app/keywords">View keyword pipeline</Link>
                </InlineStack>
                {plps.length === 0 ? (
                  <EmptyStateText title="No PLPs yet" description="Import keywords or run auto-discovery to preview product matches and generate the first draft." />
                ) : (
                  <BlockStack gap="200">
                    {plps.map((plp) => (
                      <div key={plp.id} style={{ border: "1px solid #e3e3e3", borderRadius: 12, padding: 16 }}>
                        <InlineStack align="space-between" blockAlign="start" gap="400">
                          <BlockStack gap="100">
                            <Link to={`/app/plps/${plp.id}`}>{plp.primaryKeyword}</Link>
                            <Text as="p" tone="subdued">/{plp.locale}/{plp.slug} · {plp.productCount} products · noindex {plp.noindex ? "on" : "off"}</Text>
                          </BlockStack>
                          <Badge>{STATUS_COPY[plp.status] ?? plp.status}</Badge>
                        </InlineStack>
                      </div>
                    ))}
                  </BlockStack>
                )}
              </BlockStack>
            </Card>
          </Layout.Section>
          <Layout.Section variant="oneThird">
            <Card>
              <BlockStack gap="300">
                <Text as="h2" variant="headingMd">Recommended workflow</Text>
                <WorkflowStep number="1" title="Discover or import" detail="Pull catalogue-derived ideas or paste merchant keywords." />
                <WorkflowStep number="2" title="Review intent + matches" detail="Check parsed attributes and adjust product selections before generation." />
                <WorkflowStep number="3" title="Publish carefully" detail="Only pages with 6+ products and no duplicate conflict should go live." />
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}

function MetricCard({ label, value, helpText }: { label: string; value: number; helpText: string }) {
  return (
    <Card>
      <BlockStack gap="100">
        <Text as="p" tone="subdued">{label}</Text>
        <Text as="p" variant="heading2xl">{value}</Text>
        <Text as="p" tone="subdued">{helpText}</Text>
      </BlockStack>
    </Card>
  );
}

function EmptyStateText({ title, description }: { title: string; description: string }) {
  return (
    <div style={{ padding: 24, border: "1px dashed #c9cccf", borderRadius: 12, background: "#fafafa" }}>
      <BlockStack gap="100">
        <Text as="p" fontWeight="semibold">{title}</Text>
        <Text as="p" tone="subdued">{description}</Text>
      </BlockStack>
    </div>
  );
}

function WorkflowStep({ number, title, detail }: { number: string; title: string; detail: string }) {
  return (
    <InlineStack gap="300" blockAlign="start">
      <div style={{ minWidth: 28, height: 28, borderRadius: 14, display: "grid", placeItems: "center", background: "#f1f1f1", fontWeight: 700 }}>{number}</div>
      <BlockStack gap="050">
        <Text as="p" fontWeight="semibold">{title}</Text>
        <Text as="p" tone="subdued">{detail}</Text>
      </BlockStack>
    </InlineStack>
  );
}
