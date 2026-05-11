import prisma from "../../db.server";

export async function buildSitemapAiXml(shop: string): Promise<string> {
  const plps = await prisma.plpPage.findMany({
    where: { shop, status: "published", noindex: false },
    orderBy: { updatedAt: "desc" },
  });

  const urls = plps
    .map(
      (plp) => `  <url>
    <loc>/pages/${escapeXml(plp.slug)}</loc>
    <primaryKeyword>${escapeXml(plp.primaryKeyword)}</primaryKeyword>
    <locale>${escapeXml(plp.locale)}</locale>
    <productCount>${plp.productCount}</productCount>
    <lastmod>${plp.updatedAt.toISOString()}</lastmod>
  </url>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<aiSitemap>
${urls}
</aiSitemap>\n`;
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
