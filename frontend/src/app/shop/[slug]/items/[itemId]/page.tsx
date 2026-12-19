import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicItemDetailView } from "@/components/PublicItemDetailView";
import type { PublicShopItemDetail } from "@/lib/api";
import { publicEnv } from "@/lib/env";
import { getOpenGraphImageUrl } from "@/lib/imagekit";

async function fetchItemDetailForMetadata(
  slug: string,
  itemId: string
): Promise<PublicShopItemDetail | null> {
  try {
    const normalized = slug.toLowerCase().trim();
    const res = await fetch(
      `${publicEnv.apiBaseUrl}/shops/public/${encodeURIComponent(normalized)}/items/${encodeURIComponent(itemId)}`,
      {
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(4500),
      }
    );
    if (!res.ok) return null;
    const payload = (await res.json()) as {
      success?: boolean;
      data?: PublicShopItemDetail;
    };
    return payload.success && payload.data ? payload.data : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; itemId: string }>;
}): Promise<Metadata> {
  const { slug, itemId } = await params;
  const detail = await fetchItemDetailForMetadata(slug, itemId);

  if (!detail) {
    return {
      title: "Jewellery Design — Giddalur Gold",
    };
  }

  const pageUrl = `${publicEnv.siteUrl}/shop/${detail.shop.slug}/items/${detail.item.id}`;
  const ogImage = getOpenGraphImageUrl(
    detail.item.images[0] ?? detail.shop.photo_url,
    detail.item.updated_at ?? detail.shop.updated_at
  );
  const title = `${detail.item.title} — ${detail.shop.shop_name}`;
  const description = detail.item.description
    ? `${detail.item.category_name} · ${detail.item.description}`
    : `${detail.item.category_name} from ${detail.shop.shop_name} on Giddalur Gold.`;

  return {
    title,
    description,
    openGraph: {
      type: "website",
      url: pageUrl,
      title,
      description,
      siteName: `${detail.shop.shop_name} · Giddalur Gold`,
      images: ogImage
        ? [{ url: ogImage, width: 800, height: 800, alt: detail.item.title }]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ogImage ? [ogImage] : undefined,
    },
  };
}

async function ItemDetailContent({
  params,
}: {
  params: Promise<{ slug: string; itemId: string }>;
}) {
  const { slug, itemId } = await params;
  return <PublicItemDetailView slug={slug} itemId={itemId} />;
}

export default function PublicItemDetailPage({
  params,
}: {
  params: Promise<{ slug: string; itemId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center p-8 text-sm text-[#f6dd9c]">
          Loading jewellery design...
        </div>
      }
    >
      <ItemDetailContent params={params} />
    </Suspense>
  );
}
