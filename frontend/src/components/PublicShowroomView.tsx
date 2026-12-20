"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getPublicShowroom, type PublicShowroomData } from "@/lib/api";
import { getCachedPublicData } from "@/lib/publicDataCache";
import { OptimizedImage } from "./OptimizedImage";
import { SavedItemsButton } from "./SavedItemsButton";
import { ShowroomItemCard } from "./ShowroomItemCard";

export function PublicShowroomView({ slug }: { slug: string }) {
  const cacheKey = `public:shop:${slug.toLowerCase().trim()}`;
  const [data, setData] = useState<PublicShowroomData | null>(() =>
    getCachedPublicData<PublicShowroomData>(cacheKey)
  );
  const [loading, setLoading] = useState(
    () => getCachedPublicData<PublicShowroomData>(cacheKey) === null
  );
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const catScrollRef = useRef<HTMLDivElement | null>(null);
  const [catScrollPaused, setCatScrollPaused] = useState(false);

  useEffect(() => {
    let active = true;
    getPublicShowroom(slug, (fresh) => {
      if (active) setData(fresh);
    })
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Showroom could not be loaded."
          );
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
  }, [slug]);

  // Gentle auto-scroll for categories strip when overflowing; pauses on hover/touch
  useEffect(() => {
    const el = catScrollRef.current;
    if (!el || catScrollPaused || !data || data.categories.length === 0) {
      return;
    }

    let direction = 1;
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = now - lastTime;
      lastTime = now;

      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll > 4) {
        el.scrollLeft += direction * (dt * 0.025);
        if (el.scrollLeft >= maxScroll - 1) {
          direction = -1;
        } else if (el.scrollLeft <= 0) {
          direction = 1;
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [catScrollPaused, data]);

  const filteredItems =
    data?.items.filter(
      (item) => activeCategory === "all" || item.category_id === activeCategory
    ) ?? [];

  return (
    <div className="relative flex flex-1 flex-col">
      <header className="border-b border-[#e0ac43]/25 bg-[#1b0104]/80 backdrop-blur-sm">
        <div className="mx-auto grid w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-3.5 sm:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 justify-self-start"
          >
            <Image
              src="/icons/brand-logo.png"
              alt="Gold Showroom"
              width={32}
              height={32}
              unoptimized
              className="h-8 w-8 shrink-0 object-contain"
            />
            <span className="font-display text-sm font-bold tracking-wide sm:text-lg gold-gradient-text">
              Gold Showroom
            </span>
          </Link>

          <div className="justify-self-center">
            <SavedItemsButton />
          </div>

          <Link
            href="/"
            className="justify-self-end rounded-full border border-[#e0ac43]/45 bg-[#320408] px-3.5 py-1.5 text-xs font-semibold text-[#f9e1a0] hover:border-[#f4cd71] hover:text-white"
          >
            All Shops
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-8 sm:py-10">
        {loading && (
          <div className="space-y-6">
            <div className="h-52 w-full animate-pulse rounded-2xl border border-[#e0ac43]/25 bg-[#1b0104]/70" />
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="ivory-card h-56 animate-pulse rounded-2xl sm:h-72"
                />
              ))}
            </div>
          </div>
        )}

        {!loading && error && (
          <div className="ivory-card mx-auto max-w-lg rounded-2xl p-8 text-center">
            <h1 className="font-display text-2xl font-bold text-[#43060b]">
              Showroom Not Found
            </h1>
            <p className="mt-2 text-sm text-[#6d4540]">{error}</p>
            <Link
              href="/"
              className="mt-5 inline-block rounded-xl bg-[#43060b] px-5 py-2.5 text-xs font-bold text-[#f9e1a0]"
            >
              Back to Home
            </Link>
          </div>
        )}

        {!loading && data && (
          <div className="space-y-7">
            {/* Shop Banner */}
            <section className="rounded-2xl border border-[#e0ac43]/35 bg-[#1b0104]/75 p-6 text-center sm:p-8">
              {data.shop.photo_url && (
                <div className="relative mx-auto mb-4 h-36 w-36 overflow-hidden rounded-2xl border-2 border-[#e8be5a]/85 shadow-lg sm:h-44 sm:w-44">
                  <OptimizedImage
                    src={data.shop.photo_url}
                    alt={data.shop.shop_name}
                    preset="shop"
                    version={data.shop.updated_at}
                    fill
                    priority
                    sizes="(max-width: 640px) 144px, 176px"
                    className="object-cover"
                  />
                </div>
              )}
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#eab949]">
                Digital Jewellery Showroom
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl gold-gradient-text">
                {data.shop.shop_name}
              </h1>
              <p className="mx-auto mt-2 max-w-xl text-xs text-[#f2dfb0]/90 sm:text-sm">
                {data.shop.address}
              </p>
            </section>

            {/* Categories: "All" at top, scrollable / slowly auto-scrolling categories below */}
            {data.categories.length > 0 && (
              <section aria-label="Jewellery categories" className="space-y-3">
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setActiveCategory("all")}
                    className={`cursor-pointer rounded-full px-6 py-2 text-xs font-bold tracking-wide transition sm:text-sm ${
                      activeCategory === "all"
                        ? "bg-[linear-gradient(180deg,#f6cf67_0%,#d8a431_100%)] text-[#2b0407] shadow-[0_4px_14px_rgba(244,196,79,0.28)]"
                        : "border border-[#e0ac43]/45 bg-[#2a0408] text-[#f9e1a0] hover:border-[#f4cd71]"
                    }`}
                  >
                    All
                  </button>
                </div>

                <div
                  ref={catScrollRef}
                  onMouseEnter={() => setCatScrollPaused(true)}
                  onMouseLeave={() => setCatScrollPaused(false)}
                  onTouchStart={() => setCatScrollPaused(true)}
                  onTouchEnd={() => setCatScrollPaused(false)}
                  onFocusCapture={() => setCatScrollPaused(true)}
                  onBlurCapture={() => setCatScrollPaused(false)}
                  className="mx-auto flex w-fit max-w-full items-start gap-3 overflow-x-auto px-2 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-5"
                >
                  {data.categories.map((cat) => {
                    const isActive = activeCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCategory(cat.id)}
                        className="group flex w-[74px] shrink-0 cursor-pointer flex-col items-center gap-1.5 text-center sm:w-[88px]"
                      >
                        <span
                          className={`relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl transition-all duration-200 sm:h-16 sm:w-16 ${
                            isActive
                              ? "scale-[1.03] border-2 border-[#f6cf6e] bg-[#3a060b] ring-2 ring-[#eab949]/35 shadow-[0_6px_16px_rgba(244,196,79,0.28)]"
                              : "border border-[#e0ac43]/40 bg-[#2a0408]/90 group-hover:border-[#f4cd71]"
                          }`}
                        >
                          {cat.image_url ? (
                            <OptimizedImage
                              src={cat.image_url}
                              alt={cat.name}
                              preset="category"
                              version={cat.updated_at}
                              fill
                              sizes="(max-width: 640px) 56px, 64px"
                              loading="eager"
                              className="object-cover"
                            />
                          ) : (
                            <span className="font-display text-base font-bold text-[#f9e1a0]">
                              {cat.name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </span>

                        <span
                          className={`line-clamp-2 text-[11px] leading-tight transition-colors sm:text-xs ${
                            isActive
                              ? "font-bold text-[#f6cf6e]"
                              : "font-medium text-[#fdf2d6]/90 group-hover:text-white"
                          }`}
                        >
                          {cat.name}
                        </span>

                        <span
                          aria-hidden="true"
                          className={`h-0.5 w-7 rounded-full transition-opacity ${
                            isActive
                              ? "bg-[#f6cf6e] opacity-100"
                              : "opacity-0"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Section Divider Heading */}
            <div className="flex items-center justify-center gap-3">
              <span className="h-[1px] max-w-14 flex-1 bg-gradient-to-r from-transparent to-[#e0ac43]/75 sm:max-w-28" />
              <h2 className="font-display text-center text-lg font-bold tracking-wide sm:text-2xl gold-gradient-text">
                Our Latest Designs
              </h2>
              <span className="h-[1px] max-w-14 flex-1 bg-gradient-to-l from-transparent to-[#e0ac43]/75 sm:max-w-28" />
            </div>

            {/* Items Grid or Empty State */}
            {filteredItems.length === 0 ? (
              <div className="ivory-card rounded-2xl px-6 py-12 text-center">
                <h2 className="text-lg font-bold text-[#43060b]">
                  {activeCategory === "all"
                    ? "Showroom collections coming soon"
                    : "No designs in this category"}
                </h2>
                <p className="mt-1.5 text-sm text-[#6d4540]">
                  {activeCategory === "all"
                    ? `${data.shop.shop_name} is setting up their latest jewellery designs. Contact them on WhatsApp for enquiries.`
                    : "Try selecting All or another category."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
                {filteredItems.map((item, idx) => (
                  <ShowroomItemCard
                    key={item.id}
                    item={item}
                    shopSlug={data.shop.slug}
                    eager={idx < 4}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
