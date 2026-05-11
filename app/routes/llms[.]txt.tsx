import type { LoaderFunctionArgs } from "@remix-run/node";
import { buildLlmsTxt } from "../services/aiPresence/llmsTxt.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const shop = new URL(request.url).searchParams.get("shop") ?? "development-store";
  return new Response(await buildLlmsTxt(shop), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
