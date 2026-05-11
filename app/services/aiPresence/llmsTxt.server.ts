import prisma from "../../db.server";

export async function buildLlmsTxt(shop: string): Promise<string> {
  const plps = await prisma.plpPage.findMany({
    where: { shop, status: "published", noindex: false },
    orderBy: { updatedAt: "desc" },
  });

  const lines = [
    "# Wild Palace",
    "",
    "Wild Palace sells premium wallpaper and curated wallpaper product listing pages for specific room, style, colour, and use-case intents.",
    "",
    "## Published SEO PLPs",
  ];

  for (const plp of plps) {
    lines.push(`- ${plp.primaryKeyword} (${plp.locale}) — /pages/${plp.slug} — ${plp.productCount} products`);
  }

  return `${lines.join("\n")}\n`;
}
