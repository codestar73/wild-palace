import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { redirect } from "@remix-run/node";
import { Form, useLoaderData } from "@remix-run/react";
import { Badge, BlockStack, Button, Card, Layout, Page, Text } from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import prisma from "../db.server";
import { authenticate } from "../shopify.server";
import { parseGeneratedContent } from "../services/generation/plpGenerator.server";
import { publishPlpPage } from "../services/shopify/publishing.server";

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const plp = await prisma.plpPage.findFirst({ where: { id: params.id, shop: session.shop } });
  if (!plp) throw new Response("PLP not found", { status: 404 });
  return { plp, content: parseGeneratedContent(plp.contentJson) };
};

export const action = async ({ request, params }: ActionFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const plp = await prisma.plpPage.findFirst({ where: { id: params.id, shop: session.shop } });
  if (!plp) throw new Response("PLP not found", { status: 404 });

  const content = parseGeneratedContent(plp.contentJson);
  if (!content) throw new Response("PLP content is missing", { status: 400 });

  const pageId = await publishPlpPage({
    admin,
    title: content.h1,
    slug: plp.slug,
    content,
  });

  await prisma.plpPage.update({
    where: { id: plp.id },
    data: { status: "published", shopifyPageId: pageId, noindex: false },
  });

  return redirect(`/app/plps/${plp.id}`);
};

export default function PlpDetail() {
  const { plp, content } = useLoaderData<typeof loader>();

  return (
    <Page>
      <TitleBar title={plp.primaryKeyword} />
      <Layout>
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text as="h2" variant="headingMd">{plp.primaryKeyword}</Text>
              <Badge>{plp.status}</Badge>
              <Text as="p">Slug: /pages/{plp.slug}</Text>
              <Text as="p">Products: {plp.productCount}</Text>
              <Text as="p">Noindex: {plp.noindex ? "yes" : "no"}</Text>
              {plp.status !== "published" && content ? (
                <Form method="post">
                  <Button submit variant="primary">Publish to Shopify Page</Button>
                </Form>
              ) : null}
            </BlockStack>
          </Card>
        </Layout.Section>
        <Layout.Section>
          <Card>
            <BlockStack gap="300">
              <Text as="h2" variant="headingMd">Generated content</Text>
              {content ? (
                <>
                  <Text as="h1" variant="headingLg">{content.h1}</Text>
                  <Text as="p">{content.intro}</Text>
                  {content.sections.map((section) => (
                    <BlockStack key={section.heading} gap="100">
                      <Text as="h3" variant="headingMd">{section.heading}</Text>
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
