"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Footer } from "@/components/Footer";
import { OptimizedImage } from "@/components/OptimizedImage";
import { getPublicShops, type PublicShopListItem } from "@/lib/api";
import { publicEnv } from "@/lib/env";
import { getCachedPublicData } from "@/lib/publicDataCache";
import {
  clearAllSavedItems,
  removeSavedItem,
  useSavedItems,
  type SavedJewelleryItem,
} from "@/lib/savedItems";

function getShopMonogram(shopName: string): string {
  const words = shopName.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
  }
  return shopName.trim().slice(0, 2).toUpperCase() || "GG";
}

function buildSavedEnquiryUrl(item: SavedJewelleryItem): string {
  const origin =
    typeof window !== "undefined" ? window.location.origin : publicEnv.siteUrl;
  const itemLink = `${origin}/shop/${item.shopSlug}/items/${item.id}`;
  const lines = [
    "Anna , is this Jewellery Design Available ?",
    "",
    `Item: ${item.title}`,
    `Category: ${item.categoryName}`,
    `Link: ${itemLink}`,
    ...(item.imageUrl ? [`Image: ${item.imageUrl}`] : []),
  ];
  return `https://wa.me/${item.whatsappNumber}?text=${encodeURIComponent(
    lines.join("\n")
  )}`;
}

export default function SavedItemsPage() {
  const savedItems = useSavedItems();
  const [shops, setShops] = useState<PublicShopListItem[]>(
    () => getCachedPublicData<PublicShopListItem[]>("public:shops") ?? []
  );

  useEffect(() => {
    let active = true;
    getPublicShops((fresh) => {
      if (active) setShops(fresh);
    })
      .then((list) => {
        if (active) setShops(list);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const shopsBySlug = useMemo(() => {
    const map = new Map<string, PublicShopListItem>();
    for (const shop of shops) {
      map.set(shop.slug.toLowerCase(), shop);
    }
    return map;
  }, [shops]);

  return (
    <div className="relative flex flex-1 flex-col">
      <header className="border-b border-[#e0ac43]/25 bg-[#1b0104]/80 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-3.5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <Image
              src="/icons/brand-logo.png"
              alt="Giddalur Gold"
              width={32}
              height={32}
              unoptimized
              className="h-8 w-8 object-contain"
            />
            <span className="font-display text-base font-bold tracking-wide sm:text-lg gold-gradient-text">
              Giddalur Gold
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#e0ac43]/45 bg-[#320408] px-3.5 py-1.5 text-xs font-semibold text-[#f9e1a0] hover:border-[#f4cd71] hover:text-white sm:text-sm"
          >
            <span aria-hidden="true">&larr;</span>
            <span>Home</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-8 sm:py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#eab949]">
              Saved on This Device
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl gold-gradient-text">
              Saved Designs ({savedItems.length})
            </h1>
          </div>

          {savedItems.length > 0 && (
            <button
              type="button"
              onClick={clearAllSavedItems}
              className="cursor-pointer rounded-xl border border-red-400/45 bg-red-950/60 px-4 py-2 text-xs font-semibold text-red-100 transition hover:bg-red-900/75 sm:text-sm"
            >
              Clear All Saved
            </button>
          )}
        </div>

        {savedItems.length === 0 ? (
          <div className="ivory-card mx-auto max-w-lg rounded-2xl px-6 py-12 text-center">
            <h2 className="text-lg font-bold text-[#43060b]">
              No saved jewellery designs yet
            </h2>
            <p className="mt-1.5 text-sm text-[#6d4540]">
              Tap the heart icon on any jewellery design to save it here for
              quick access.
            </p>
            <Link
              href="/"
              className="mt-5 inline-block rounded-xl bg-[linear-gradient(180deg,#f6cf67_0%,#d8a431_100%)] px-5 py-2.5 text-xs font-bold text-[#2b0407] shadow-md transition hover:brightness-105"
            >
              Explore Gold Shops
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {savedItems.map((item, idx) => {
              const shopMeta = shopsBySlug.get(item.shopSlug.toLowerCase());
              const shopPhotoUrl =
                shopMeta?.photo_url ?? item.shopPhotoUrl ?? null;

              return (
                <article
                  key={item.id}
                  className="ivory-card flex flex-col overflow-hidden rounded-2xl"
                >
                  <Link
                    href={`/shop/${item.shopSlug}/items/${item.id}`}
                    className="relative block h-52 w-full bg-[#2a0408]/10"
                  >
                    {item.imageUrl ? (
                      <OptimizedImage
                        src={item.imageUrl}
                        alt={item.title}
                        preset="listing"
                        fill
                        loading={idx === 0 ? "eager" : "lazy"}
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs font-semibold text-[#7d5248]">
                        No image
                      </div>
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-block shrink-0 rounded-full bg-[#5a1414]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#5a1414]">
                          {item.categoryName}
                        </span>
                        <Link
                          href={`/shop/${item.shopSlug}`}
                          className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[#754d46] hover:text-[#43060b] hover:underline"
                        >
                          {shopPhotoUrl ? (
                            <span className="relative h-5 w-5 shrink-0 overflow-hidden rounded-full border border-[#c78f28] bg-[#2a0408]">
                              <OptimizedImage
                                src={shopPhotoUrl}
                                alt={item.shopName}
                                preset="thumbnail"
                                version={shopMeta?.updated_at}
                                fill
                                sizes="20px"
                                className="object-cover"
                              />
                            </span>
                          ) : (
                            <span
                              aria-hidden="true"
                              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#c78f28] bg-[#6d0b14] text-[9px] font-bold text-[#f9e1a0]"
                            >
                              {getShopMonogram(item.shopName)}
                            </span>
                          )}
                          <span className="truncate">{item.shopName}</span>
                        </Link>
                      </div>
                      <Link
                        href={`/shop/${item.shopSlug}/items/${item.id}`}
                        className="mt-2 block text-base font-bold text-[#43060b] hover:text-[#7a1118]"
                      >
                        {item.title}
                      </Link>
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-[#d4a13e]/35 pt-3">
                      <a
                        href={buildSavedEnquiryUrl(item)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#168a44] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#127338]"
                      >
                        <span>Enquire</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => removeSavedItem(item.id)}
                        aria-label={`Delete ${item.title} from saved`}
                        className="cursor-pointer rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 transition hover:bg-red-100"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
