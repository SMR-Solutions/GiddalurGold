import type { MetadataRoute } from "next";
import type { PublicShopListItem } from "@/lib/api";
import { publicEnv } from "@/lib/env";

async function fetchPublicShopSlugs(): Promise<PublicShopListItem[]> {
  try {
    const res = await fetch(`${publicEnv.apiBaseUrl}/shops/public`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as {
      success?: boolean;
      data?: PublicShopListItem[];
    };
    return payload.success && Array.isArray(payload.data) ? payload.data : [];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPaths = ["", "/about", "/contact", "/join", "/privacy", "/terms"];
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = staticPaths.map((path) => ({
    url: `${publicEnv.siteUrl}${path}`,
    lastModified: now,
    changeFrequency: path === "" ? "daily" : "monthly",
    priority: path === "" ? 1.0 : 0.7,
  }));

  const shops = await fetchPublicShopSlugs();
  const shopEntries: MetadataRoute.Sitemap = shops.map((shop) => ({
    url: `${publicEnv.siteUrl}/shop/${shop.slug}`,
    lastModified: shop.updated_at ? new Date(shop.updated_at) : now,
    changeFrequency: "daily",
    priority: 0.9,
  }));

  return [...staticEntries, ...shopEntries];
}
