import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { Form, useLoaderData } from "@remix-run/react";
import { BlockStack, Button, Card, Layout, Page, Select, Text, TextField } from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { useState } from "react";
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
  const [aiProvider, setAiProvider] = useState(settings.aiProvider);
  const [aiModel, setAiModel] = useState(settings.aiModel);
  const [defaultLocales, setDefaultLocales] = useState(settings.defaultLocales);
  const [brandTone, setBrandTone] = useState(settings.brandTone);
  const [competitorUrls, setCompetitorUrls] = useState(competitors);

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
                  value={aiProvider}
                  onChange={setAiProvider}
                  options={[{ label: "OpenAI", value: "openai" }, { label: "Mock/demo", value: "mock" }]}
                />
                <TextField label="AI model" name="aiModel" value={aiModel} onChange={setAiModel} autoComplete="off" />
                <TextField label="Default locales" name="defaultLocales" value={defaultLocales} onChange={setDefaultLocales} autoComplete="off" helpText="Comma-separated locale IDs, e.g. en-us,en-au,de-de" />
                <TextField label="Brand tone" name="brandTone" value={brandTone} onChange={setBrandTone} autoComplete="off" />
                <TextField label="Competitor URLs" name="competitorUrls" value={competitorUrls} onChange={setCompetitorUrls} multiline={4} autoComplete="off" />
                <Button submit variant="primary">Save settings</Button>
              </BlockStack>
            </Form>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
