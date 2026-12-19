"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getPublicShops, type PublicShopListItem } from "@/lib/api";
import { getCachedPublicData } from "@/lib/publicDataCache";
import { OptimizedImage } from "./OptimizedImage";
import { ShopCrest } from "./ShopCrest";

function getMonogram(shopName: string): string {
  const words = shopName.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
  }
  return shopName.trim().slice(0, 2).toUpperCase() || "GG";
}

export function JoinedShopsSection() {
  const [shops, setShops] = useState<PublicShopListItem[]>(
    () => getCachedPublicData<PublicShopListItem[]>("public:shops") ?? []
  );
  const [loading, setLoading] = useState(
    () => getCachedPublicData<PublicShopListItem[]>("public:shops") === null
  );

  useEffect(() => {
    let active = true;
    getPublicShops((fresh) => {
      if (active) setShops(fresh);
    })
      .then((data) => {
        if (active) {
          setShops(data);
        }
      })
      .catch(() => {
        if (active) {
          setShops((prev) => prev);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section aria-labelledby="joined-shops-heading" className="w-full">
      {/* Section Heading */}
      <div className="mb-5 flex items-center justify-center gap-3">
        <span className="h-[1px] flex-1 max-w-14 bg-gradient-to-r from-transparent to-[#e0ac43]/75 sm:max-w-28" />
        <h2
          id="joined-shops-heading"
          className="font-display text-center text-lg font-bold tracking-wide sm:text-2xl gold-gradient-text"
        >
          Joined Gold Shops
        </h2>
        <span className="h-[1px] flex-1 max-w-14 bg-gradient-to-l from-transparent to-[#e0ac43]/75 sm:max-w-28" />
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="flex flex-wrap justify-center gap-3.5 sm:gap-5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="ivory-card h-44 w-[calc(50%-0.45rem)] animate-pulse rounded-2xl sm:h-48 sm:w-52"
            />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && shops.length === 0 && (
        <div className="ivory-card mx-auto max-w-md rounded-2xl px-6 py-8 text-center">
          <p className="text-sm font-semibold text-[#43060b]">
            Gold shops are joining soon!
          </p>
          <p className="mt-1 text-xs text-[#6d4540]">
            Own a jewellery shop? Tap JOIN below to create your showroom.
          </p>
        </div>
      )}

      {/* Real Joined Shops Cards */}
      {!loading && shops.length > 0 && (
        <div className="flex flex-wrap justify-center gap-3.5 sm:gap-5">
          {shops.map((shop, idx) => (
            <Link
              key={shop.id}
              href={`/shop/${shop.slug}`}
              className="ivory-card group flex w-[calc(50%-0.45rem)] flex-col items-center justify-between rounded-2xl px-3 py-4 text-center transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(244,196,79,0.22)] sm:w-56 sm:px-5 sm:py-5"
            >
              {shop.photo_url ? (
                <div className="relative h-32 w-32 overflow-hidden rounded-2xl border-2 border-[#d4a13e] bg-[#2a0408] shadow-[0_6px_14px_rgba(32,4,8,0.24)] transition-transform duration-200 group-hover:scale-[1.03] sm:h-40 sm:w-40">
                  <OptimizedImage
                    src={shop.photo_url}
                    alt={shop.shop_name}
                    preset="shop"
                    version={shop.updated_at}
                    fill
                    priority={idx < 4}
                    loading={idx < 4 ? "eager" : "lazy"}
                    sizes="(max-width: 640px) 128px, 160px"
                    className="object-cover"
                  />
                </div>
              ) : (
                <ShopCrest
                  monogram={getMonogram(shop.shop_name)}
                  crestBg="#6d0b14"
                />
              )}

              <h3 className="mt-3 line-clamp-2 text-sm font-bold tracking-tight text-[#43060b] sm:mt-3.5 sm:text-base">
                {shop.shop_name}
              </h3>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
