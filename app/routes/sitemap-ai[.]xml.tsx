import type { LoaderFunctionArgs } from "@remix-run/node";
import { buildSitemapAiXml } from "../services/aiPresence/sitemapAi.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const shop = new URL(request.url).searchParams.get("shop") ?? "development-store";
  return new Response(await buildSitemapAiXml(shop), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
