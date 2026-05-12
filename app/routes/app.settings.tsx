import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { Form, useLoaderData } from "@remix-run/react";
import { BlockStack, Button, Card, Layout, Page, Select, Text, TextField } from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import prisma from "../db.server";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const settings = await prisma.appSettings.upsert({
    where: { shop: session.shop },
    update: {},
    create: { shop: session.shop },
  });
  return { settings };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const formData = await request.formData();
  await prisma.appSettings.upsert({
    where: { shop: session.shop },
    update: {
      aiProvider: String(formData.get("aiProvider") ?? "openai"),
      aiModel: String(formData.get("aiModel") ?? "gpt-4o-mini"),
      defaultLocales: String(formData.get("defaultLocales") ?? "en-us"),
      brandTone: String(formData.get("brandTone") ?? "Premium, practical, interior-design-led"),
      competitorUrls: JSON.stringify(String(formData.get("competitorUrls") ?? "").split(/\n|,/).map((url) => url.trim()).filter(Boolean)),
    },
    create: {
      shop: session.shop,
      aiProvider: String(formData.get("aiProvider") ?? "openai"),
      aiModel: String(formData.get("aiModel") ?? "gpt-4o-mini"),
      defaultLocales: String(formData.get("defaultLocales") ?? "en-us"),
      brandTone: String(formData.get("brandTone") ?? "Premium, practical, interior-design-led"),
      competitorUrls: JSON.stringify(String(formData.get("competitorUrls") ?? "").split(/\n|,/).map((url) => url.trim()).filter(Boolean)),
    },
  });
  return { saved: true };
};

export default function Settings() {
  const { settings } = useLoaderData<typeof loader>();
  const competitors = JSON.parse(settings.competitorUrls || "[]").join("\n");

  return (
    <Page>
      <TitleBar title="Settings" />
      <Layout>
        <Layout.Section>
          <Card>
            <Form method="post">
              <BlockStack gap="400">
                <Text as="h2" variant="headingMd">Generation settings</Text>
                <Select
                  label="AI provider"
                  name="aiProvider"
                  defaultValue={settings.aiProvider}
                  options={[{ label: "OpenAI", value: "openai" }, { label: "Mock/demo", value: "mock" }]}
                />
                <TextField label="AI model" name="aiModel" defaultValue={settings.aiModel} autoComplete="off" />
                <TextField label="Default locales" name="defaultLocales" defaultValue={settings.defaultLocales} autoComplete="off" helpText="Comma-separated locale IDs, e.g. en-us,en-au,de-de" />
                <TextField label="Brand tone" name="brandTone" defaultValue={settings.brandTone} autoComplete="off" />
                <TextField label="Competitor URLs" name="competitorUrls" defaultValue={competitors} multiline={4} autoComplete="off" />
                <Button submit variant="primary">Save settings</Button>
              </BlockStack>
            </Form>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
