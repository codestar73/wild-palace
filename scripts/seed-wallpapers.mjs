import { PrismaClient } from "@prisma/client";

const shop = process.env.SHOPIFY_SEED_SHOP ?? process.env.SHOPIFY_SHOP ?? "wilestore-dkufeerr.myshopify.com";
const prisma = new PrismaClient();

const products = [
  ["Botanical Garden Sage Wallpaper", ["botanical", "sage", "green", "living room", "bedroom", "nature", "premium", "calm"], "Soft sage botanical wallpaper with layered leaves for bright living rooms and relaxed bedrooms."],
  ["Botanical Palm Living Room Wallpaper", ["botanical", "palm", "green", "living room", "tropical", "premium", "statement"], "Elegant palm wallpaper designed for living rooms that need natural movement without feeling too dark."],
  ["Botanical Meadow Bedroom Wallpaper", ["botanical", "meadow", "bedroom", "green", "floral", "soft", "premium"], "A soft meadow-inspired botanical wallpaper for bedrooms, guest rooms, and calm reading corners."],
  ["Midnight Blue Star Kids Wallpaper", ["midnight blue", "blue", "kids room", "children", "stars", "playroom", "calm"], "Deep but friendly blue star wallpaper for kids rooms, balanced with playful light motifs."],
  ["Peel and Stick Linen Wallpaper for Renters", ["peel and stick", "renters", "removable", "linen", "neutral", "apartment", "easy install"], "Removable peel and stick wallpaper with a linen texture for renters and temporary apartment upgrades."],
  ["Peel and Stick Botanical Rental Wallpaper", ["peel and stick", "renters", "removable", "botanical", "green", "apartment", "easy install"], "A renter-friendly botanical peel and stick wallpaper that adds greenery without permanent installation."],
  ["Neutral Clay Textured Wallpaper", ["neutral", "clay", "textured", "living room", "bedroom", "warm", "minimal"], "Warm clay textured wallpaper for minimal living rooms, bedrooms, and calm modern interiors."],
  ["Sustainable Forest Green Wallpaper", ["sustainable", "forest green", "green", "botanical", "eco", "living room", "bedroom"], "Forest green wallpaper with sustainable positioning and rich natural colour for considered interiors."],
  ["Pastel Clouds Kids Room Wallpaper", ["pastel", "kids room", "children", "clouds", "playroom", "soft", "nursery"], "Soft pastel cloud wallpaper for kids rooms, nurseries, and gentle play spaces."],
  ["Art Deco Gold Living Room Wallpaper", ["art deco", "gold", "living room", "premium", "statement", "geometric"], "Premium art deco wallpaper with gold geometric detail for polished living rooms and feature walls."],
  ["Scandinavian Birch Wallpaper", ["scandinavian", "birch", "neutral", "bedroom", "living room", "minimal", "nature"], "Light Scandinavian birch wallpaper for airy living rooms and bedrooms with natural restraint."],
  ["Blue Botanical Bathroom Wallpaper", ["blue", "botanical", "bathroom", "powder room", "premium", "fresh"], "Fresh blue botanical wallpaper for bathrooms and powder rooms, with crisp decorative detail."],
];

async function shopifyGraphql(accessToken, query, variables) {
  const response = await fetch(`https://${shop}/admin/api/2026-07/graphql.json`, {
    method: "POST",
    headers: {
      "X-Shopify-Access-Token": accessToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = await response.json();
  if (!response.ok || json.errors) {
    throw new Error(JSON.stringify(json.errors ?? json, null, 2));
  }
  return json.data;
}

const session = await prisma.session.findFirst({
  where: { shop, isOnline: false },
  orderBy: { id: "asc" },
});

if (!session) {
  throw new Error(`No offline Shopify session found for ${shop}. Run/visit the app install flow first.`);
}

let created = 0;
let skipped = 0;

for (const [title, tags, descriptionHtml] of products) {
  const existing = await shopifyGraphql(session.accessToken, `#graphql
    query Existing($query: String!) {
      products(first: 1, query: $query) { edges { node { id title } } }
    }
  `, { query: `title:'${title.replaceAll("'", "\\'")}'` });

  if (existing.products.edges.length > 0) {
    skipped += 1;
    continue;
  }

  const data = await shopifyGraphql(session.accessToken, `#graphql
    mutation CreateProduct($product: ProductCreateInput!) {
      productCreate(product: $product) {
        product { id title }
        userErrors { field message }
      }
    }
  `, {
    product: {
      title,
      descriptionHtml: `<p>${descriptionHtml}</p>`,
      tags,
      vendor: "Wild Palace Demo",
      productType: "Wallpaper",
      status: "ACTIVE",
    },
  });

  const errors = data.productCreate.userErrors;
  if (errors.length) throw new Error(errors.map((error) => error.message).join(", "));
  created += 1;
}

console.log(`Seed complete for ${shop}: created ${created}, skipped ${skipped}.`);
await prisma.$disconnect();
