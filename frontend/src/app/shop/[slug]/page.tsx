import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicShowroomView } from "@/components/PublicShowroomView";
import type { PublicShowroomData } from "@/lib/api";
import { publicEnv } from "@/lib/env";
import { getOpenGraphImageUrl } from "@/lib/imagekit";

async function fetchShowroomForMetadata(
  slug: string
): Promise<PublicShowroomData | null> {
  try {
    const normalized = slug.toLowerCase().trim();
    const res = await fetch(
      `${publicEnv.apiBaseUrl}/shops/public/${encodeURIComponent(normalized)}`,
      {
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(4500),
      }
    );
    if (!res.ok) return null;
    const payload = (await res.json()) as {
      success?: boolean;
      data?: PublicShowroomData;
    };
    return payload.success && payload.data ? payload.data : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const showroom = await fetchShowroomForMetadata(slug);

  if (!showroom) {
    return {
      title: "Jewellery Showroom — Giddalur Gold",
    };
  }

  const pageUrl = `${publicEnv.siteUrl}/shop/${showroom.shop.slug}`;
  const ogImage = getOpenGraphImageUrl(
    showroom.shop.photo_url,
    showroom.shop.updated_at
  );
  const title = `${showroom.shop.shop_name} — Digital Jewellery Showroom`;
  const description = `Explore jewellery collections from ${showroom.shop.shop_name} (${showroom.shop.address}) on Giddalur Gold.`;

  return {
    title,
    description,
    openGraph: {
      type: "website",
      url: pageUrl,
      title,
      description,
      siteName: "Giddalur Gold",
      images: ogImage
        ? [
            {
              url: ogImage,
              width: 800,
              height: 800,
              alt: showroom.shop.shop_name,
            },
          ]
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

async function ShowroomContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <PublicShowroomView slug={slug} />;
}

export default function PublicShowroomPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center p-8 text-sm text-[#f6dd9c]">
          Loading showroom...
        </div>
      }
    >
      <ShowroomContent params={params} />
    </Suspense>
  );
}
