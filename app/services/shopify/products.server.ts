import type { AdminApiContext } from "@shopify/shopify-app-remix/server";
import type { CatalogProduct } from "../types.server";

interface ShopifyProductNode {
  id: string;
  title: string;
  handle: string;
  description: string;
  tags: string[];
  featuredImage?: { url: string } | null;
  onlineStorePreviewUrl?: string | null;
  onlineStoreUrl?: string | null;
  collections: { edges: Array<{ node: { title: string } }> };
  variants: { edges: Array<{ node: { price: string; currencyCode?: string } }> };
}

export async function fetchCatalogProducts(admin: AdminApiContext, first = 100): Promise<CatalogProduct[]> {
  const response = await admin.graphql(
    `#graphql
      query WildPalaceProducts($first: Int!) {
        products(first: $first) {
          edges {
            node {
              id
              title
              handle
              description
              tags
              featuredImage { url }
              onlineStorePreviewUrl
              onlineStoreUrl
              collections(first: 10) { edges { node { title } } }
              variants(first: 1) { edges { node { price } } }
            }
          }
        }
      }`,
    { variables: { first } },
  );

  const json = await response.json();
  const edges = json.data?.products?.edges ?? [];

  return edges.map(({ node }: { node: ShopifyProductNode }) => ({
    id: node.id,
    title: node.title,
    handle: node.handle,
    description: node.description ?? "",
    tags: node.tags ?? [],
    collections: node.collections.edges.map((edge) => edge.node.title),
    imageUrl: node.featuredImage?.url,
    previewUrl: node.onlineStorePreviewUrl ?? node.onlineStoreUrl ?? undefined,
    price: node.variants.edges[0]?.node.price,
  }));
}
