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
  ["Botanical Fern Living Room Wallpaper", ["botanical", "fern", "green", "living room", "nature", "calm"], "Layered fern botanical wallpaper for relaxed living rooms and natural feature walls."],
  ["Botanical Vine Bedroom Wallpaper", ["botanical", "vine", "green", "bedroom", "soft", "nature"], "Soft vine botanical wallpaper designed for bedrooms, guest rooms, and calm interiors."],
  ["Botanical Leaf Hallway Wallpaper", ["botanical", "leaf", "green", "hallway", "nature", "fresh"], "Fresh green leaf wallpaper that brings botanical detail to narrow hallways and entry spaces."],
  ["Botanical Cream Kitchen Wallpaper", ["botanical", "cream", "kitchen", "neutral", "washable", "fresh"], "Cream botanical wallpaper for bright kitchens that need a gentle decorative pattern."],
  ["Floral Botanical Nursery Wallpaper", ["botanical", "floral", "nursery", "children", "soft", "cream"], "Gentle floral botanical wallpaper for nurseries and soft child-friendly rooms."],
  ["Botanical Peel and Stick Wallpaper", ["botanical", "peel and stick", "removable", "renters", "green", "easy install"], "Renter-friendly botanical peel and stick wallpaper with removable installation."],
  ["Neutral Linen Living Room Wallpaper", ["neutral", "linen", "living room", "minimalist", "textured", "warm"], "Neutral linen textured wallpaper for warm modern living rooms."],
  ["Cream Minimalist Living Room Wallpaper", ["cream", "minimalist", "living room", "neutral", "warm", "calm"], "Cream minimalist wallpaper for understated living room updates."],
  ["Green Geometric Living Room Wallpaper", ["green", "geometric", "living room", "statement", "modern"], "Modern green geometric wallpaper for living rooms and stylish feature walls."],
  ["Vintage Floral Living Room Wallpaper", ["vintage", "floral", "living room", "cream", "premium"], "Vintage floral wallpaper for characterful living rooms with soft heritage detail."],
  ["Washable Kitchen Leaf Wallpaper", ["washable", "kitchen", "botanical", "leaf", "green", "fresh"], "Washable leaf wallpaper for kitchens, breakfast nooks, and busy family spaces."],
  ["Peel and Stick Neutral Apartment Wallpaper", ["peel and stick", "renters", "removable", "neutral", "apartment", "easy install"], "Neutral peel and stick wallpaper for renter-friendly apartment makeovers."],
  ["Peel and Stick Blue Wallpaper", ["peel and stick", "removable", "blue", "renters", "apartment", "easy install"], "Blue removable peel and stick wallpaper for simple temporary decorating."],
  ["Peel and Stick Green Living Room Wallpaper", ["peel and stick", "removable", "green", "living room", "renters", "easy install"], "Green peel and stick wallpaper for renter-friendly living room updates."],
  ["Removable Floral Bedroom Wallpaper", ["removable", "peel and stick", "floral", "bedroom", "renters", "soft"], "Removable floral wallpaper for bedrooms where easy installation matters."],
  ["Removable Kids Room Wallpaper", ["removable", "peel and stick", "kids room", "children", "playroom", "soft"], "Child-friendly removable wallpaper for kids rooms and playful corners."],
  ["Blue Clouds Kids Room Wallpaper", ["blue", "kids room", "children", "clouds", "playroom", "soft"], "Soft blue cloud wallpaper for kids rooms and relaxed play spaces."],
  ["Blue Safari Kids Wallpaper", ["blue", "kids room", "children", "safari", "animals", "playroom"], "Friendly blue safari wallpaper for kids rooms with playful animal details."],
  ["Pastel Star Kids Room Wallpaper", ["pastel", "kids room", "children", "stars", "nursery", "soft"], "Soft pastel star wallpaper for kids rooms and nurseries."],
  ["Cream Rainbow Nursery Wallpaper", ["cream", "nursery", "kids room", "children", "soft", "pastel"], "Cream rainbow nursery wallpaper with gentle child-friendly colour."],
  ["Floral Nursery Wallpaper", ["floral", "nursery", "kids room", "children", "soft", "pink"], "Soft floral nursery wallpaper for baby rooms and gentle kids spaces."],
  ["Sustainable Meadow Wallpaper", ["sustainable", "botanical", "green", "bedroom", "living room", "eco"], "Sustainable meadow wallpaper with soft botanical detail for considered interiors."],
  ["Sustainable Neutral Living Room Wallpaper", ["sustainable", "neutral", "living room", "eco", "minimalist", "warm"], "Sustainable neutral wallpaper for warm living rooms and eco-conscious homes."],
  ["Sustainable Blue Bathroom Wallpaper", ["sustainable", "blue", "bathroom", "powder room", "eco", "fresh"], "Sustainable blue wallpaper for fresh bathrooms and compact powder rooms."],
  ["Art Deco Cream Living Room Wallpaper", ["art deco", "cream", "living room", "geometric", "premium", "statement"], "Cream art deco wallpaper with geometric detail for polished living rooms."],
  ["Art Deco Green Bedroom Wallpaper", ["art deco", "green", "bedroom", "geometric", "premium", "statement"], "Green art deco wallpaper for bedrooms with soft geometric drama."],
  ["Gold Geometric Hallway Wallpaper", ["gold", "geometric", "hallway", "art deco", "premium", "statement"], "Gold geometric wallpaper for hallways, entryways, and compact feature walls."],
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
