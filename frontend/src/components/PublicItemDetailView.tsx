"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  getPublicShopItem,
  getSeededShopItemFromCache,
  type PublicShopItemDetail,
} from "@/lib/api";
import { publicEnv } from "@/lib/env";
import { toggleSavedItem, useSavedItems } from "@/lib/savedItems";
import { FullscreenZoomPreview } from "./FullscreenZoomPreview";
import { OptimizedImage } from "./OptimizedImage";
import { SavedItemsButton } from "./SavedItemsButton";
import { ShowroomItemCard } from "./ShowroomItemCard";

export function PublicItemDetailView({
  slug,
  itemId,
}: {
  slug: string;
  itemId: string;
}) {
  const [data, setData] = useState<PublicShopItemDetail | null>(() =>
    getSeededShopItemFromCache(slug, itemId)
  );
  const [loading, setLoading] = useState(
    () => getSeededShopItemFromCache(slug, itemId) === null
  );
  const [error, setError] = useState<string | null>(null);
  const [gallery, setGallery] = useState<{
    activeIdx: number;
    loadedIndices: number[];
  }>({ activeIdx: 0, loadedIndices: [0] });
  const { activeIdx, loadedIndices } = gallery;
  const [isPaused, setIsPaused] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipedRef = useRef(false);

  const [shareOpen, setShareOpen] = useState(false);
  const [othersExpanded, setOthersExpanded] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const savedItems = useSavedItems();
  const isSaved = data
    ? savedItems.some((entry) => entry.id === data.item.id)
    : false;

  useEffect(() => {
    let active = true;
    getPublicShopItem(slug, itemId, (fresh) => {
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
            err instanceof Error ? err.message : "Item could not be loaded."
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
  }, [slug, itemId]);

  const imageCount = data?.item.images.length ?? 0;

  // Advance active slide and lazily unlock gallery images when auto-playing
  useEffect(() => {
    if (imageCount <= 1 || isPaused || previewOpen) return;
    const timer = window.setInterval(() => {
      setGallery((prev) => {
        const next = (prev.activeIdx + 1) % imageCount;
        return {
          activeIdx: next,
          loadedIndices: prev.loadedIndices.includes(next)
            ? prev.loadedIndices
            : [...prev.loadedIndices, next],
        };
      });
    }, 3500);
    return () => window.clearInterval(timer);
  }, [imageCount, isPaused, previewOpen]);

  const openZoomPreview = () => {
    if (typeof window !== "undefined") {
      window.history.pushState(
        { ...(window.history.state ?? {}), ggZoomModal: true },
        ""
      );
    }
    setPreviewOpen(true);
  };

  const closeZoomPreview = () => {
    if (
      typeof window !== "undefined" &&
      (window.history.state as { ggZoomModal?: boolean } | null)?.ggZoomModal
    ) {
      window.history.back();
      return;
    }
    setPreviewOpen(false);
  };

  useEffect(() => {
    const handlePopState = () => {
      setPreviewOpen(false);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (!shareOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShareOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shareOpen]);

  const selectGalleryImage = (idx: number) => {
    setGallery((prev) => ({
      activeIdx: idx,
      loadedIndices: prev.loadedIndices.includes(idx)
        ? prev.loadedIndices
        : [...prev.loadedIndices, idx],
    }));
  };

  const getItemUrl = (detail: PublicShopItemDetail): string => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : publicEnv.siteUrl;
    return `${origin}/shop/${detail.shop.slug}/items/${detail.item.id}`;
  };

  const buildWhatsappEnquiryUrl = (detail: PublicShopItemDetail): string => {
    const itemLink = getItemUrl(detail);

    const messageLines = [
      "Anna , is this Jewellery Design available ?",
      "",
      detail.item.title,
      itemLink,
    ];

    return `https://wa.me/${detail.shop.whatsapp_number}?text=${encodeURIComponent(
      messageLines.join("\n")
    )}`;
  };

  const showTempFeedback = (msg: string) => {
    setShareFeedback(msg);
    window.setTimeout(() => setShareFeedback(null), 3000);
  };

  const handleToggleSave = () => {
    if (!data) return;
    toggleSavedItem({
      id: data.item.id,
      shopSlug: data.shop.slug,
      shopName: data.shop.shop_name,
      shopPhotoUrl: data.shop.photo_url ?? null,
      whatsappNumber: data.shop.whatsapp_number,
      title: data.item.title,
      categoryName: data.item.category_name,
      imageUrl: data.item.images[0] ?? null,
    });
  };

  const handleShareWhatsapp = () => {
    if (!data) return;
    const url = getItemUrl(data);
    const text = [
      data.item.title,
      `Check out "${data.item.title}" from ${data.shop.shop_name} on Gold Showroom:`,
      url,
    ].join("\n");
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleShareInstagram = async () => {
    if (!data) return;
    const url = getItemUrl(data);
    try {
      await navigator.clipboard.writeText(
        `${data.item.title} — ${data.shop.shop_name}\n${url}`
      );
      showTempFeedback("Link copied! Paste it in Instagram to share.");
    } catch {
      showTempFeedback("Opening Instagram...");
    }
    window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
  };

  const handleShareOthers = async () => {
    if (!data) return;
    const url = getItemUrl(data);
    const shareText = `Check out "${data.item.title}" from ${data.shop.shop_name} on Gold Showroom`;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `${data.item.title} — ${data.shop.shop_name}`,
          text: shareText,
          url,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }

    setOthersExpanded((prev) => !prev);
  };

  const handleCopyLink = async () => {
    if (!data) return;
    const url = getItemUrl(data);
    try {
      await navigator.clipboard.writeText(url);
      showTempFeedback("Item link copied to clipboard!");
    } catch {
      showTempFeedback(`Share link: ${url}`);
    }
  };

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
            href={`/shop/${slug}`}
            className="inline-flex max-w-[130px] items-center gap-1.5 justify-self-end truncate rounded-full border border-[#e0ac43]/45 bg-[#320408] px-3 py-1.5 text-xs font-semibold text-[#f9e1a0] hover:border-[#f4cd71] hover:text-white sm:max-w-[200px] sm:px-3.5"
          >
            <span aria-hidden="true">&larr;</span>
            <span className="truncate">
              {data ? data.shop.shop_name : "Showroom"}
            </span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-0 pb-8 pt-0 lg:space-y-10 lg:px-8 lg:py-10">
        {loading && (
          <div className="ivory-card overflow-hidden !rounded-none !border-0 lg:!rounded-2xl lg:!border-[1.5px] lg:grid lg:grid-cols-2">
            <div className="aspect-square w-full animate-pulse bg-[#e7d199]/40 sm:h-[460px] md:h-[520px] lg:h-auto lg:aspect-square" />
            <div className="space-y-4 p-5 sm:p-8">
              <div className="h-6 w-28 animate-pulse rounded-full bg-[#d4a13e]/30" />
              <div className="h-8 w-3/4 animate-pulse rounded bg-[#d4a13e]/30" />
              <div className="h-20 w-full animate-pulse rounded bg-[#d4a13e]/20" />
            </div>
          </div>
        )}

        {!loading && error && (
          <div className="px-4 pt-6 sm:px-8 lg:px-0 lg:pt-0">
            <div className="ivory-card mx-auto max-w-lg rounded-2xl p-8 text-center">
              <h1 className="font-display text-2xl font-bold text-[#43060b]">
                Design Not Found
              </h1>
              <p className="mt-2 text-sm text-[#6d4540]">{error}</p>
              <Link
                href={`/shop/${slug}`}
                className="mt-5 inline-block rounded-xl bg-[#43060b] px-5 py-2.5 text-xs font-bold text-[#f9e1a0]"
              >
                Back to Showroom
              </Link>
            </div>
          </div>
        )}

        {!loading && data && (
          <>
            {/* Main Item Showcase:
                - Small/Medium: Full-bleed edge-to-edge top images (no border), Details below
                - Large (lg+): Images left, Details right */}
            <article className="ivory-card overflow-hidden !rounded-none !border-0 lg:!rounded-2xl lg:!border-[1.5px] lg:grid lg:grid-cols-2 lg:items-stretch">
              {/* Images Column */}
              <div className="flex flex-col border-b border-[#d4a13e]/35 lg:border-b-0 lg:border-r">
                <div
                  onMouseEnter={() => setIsPaused(true)}
                  onMouseLeave={() => setIsPaused(false)}
                  onTouchStart={(e) => {
                    setIsPaused(true);
                    const touch = e.touches[0];
                    if (touch) {
                      touchStartRef.current = {
                        x: touch.clientX,
                        y: touch.clientY,
                      };
                      swipedRef.current = false;
                    }
                  }}
                  onTouchMove={(e) => {
                    const start = touchStartRef.current;
                    const touch = e.touches[0];
                    if (!start || !touch) return;
                    const dx = touch.clientX - start.x;
                    const dy = touch.clientY - start.y;
                    if (Math.abs(dx) > 20 && Math.abs(dx) > Math.abs(dy)) {
                      swipedRef.current = true;
                    }
                  }}
                  onTouchEnd={(e) => {
                    setIsPaused(false);
                    const start = touchStartRef.current;
                    const touch = e.changedTouches[0];
                    touchStartRef.current = null;
                    if (!start || !touch || data.item.images.length <= 1) {
                      return;
                    }
                    const dx = touch.clientX - start.x;
                    const dy = touch.clientY - start.y;
                    if (
                      Math.abs(dx) >= 40 &&
                      Math.abs(dx) > Math.abs(dy) * 1.1
                    ) {
                      swipedRef.current = true;
                      selectGalleryImage(
                        dx < 0
                          ? (activeIdx + 1) % data.item.images.length
                          : (activeIdx - 1 + data.item.images.length) %
                              data.item.images.length
                      );
                      window.setTimeout(() => {
                        swipedRef.current = false;
                      }, 250);
                    }
                  }}
                  className="relative aspect-square w-full overflow-hidden bg-[#1b0104] touch-pan-y sm:aspect-auto sm:h-[460px] md:h-[520px] lg:aspect-square lg:h-auto lg:flex-1"
                >
                  {data.item.images.length > 0 ? (
                    data.item.images.map((imgUrl, idx) =>
                      loadedIndices.includes(idx) ? (
                        <button
                          key={`${data.item.id}-${imgUrl}-${idx}`}
                          type="button"
                          aria-hidden={idx !== activeIdx}
                          onClick={() => {
                            if (swipedRef.current) return;
                            openZoomPreview();
                          }}
                          aria-label="Open high resolution preview"
                          className={`absolute inset-0 block h-full w-full cursor-zoom-in transition-opacity duration-500 ${
                            idx === activeIdx
                              ? "z-[1] opacity-100"
                              : "pointer-events-none z-0 opacity-0"
                          }`}
                        >
                          <OptimizedImage
                            src={imgUrl}
                            alt={`${data.item.title} photo ${idx + 1}`}
                            preset="detail"
                            version={data.item.updated_at}
                            fill
                            priority={idx === 0}
                            loading={idx === 0 ? "eager" : "lazy"}
                            sizes="(max-width: 1024px) 100vw, 512px"
                            skeletonClassName="bg-[#2b0407]"
                            className="object-cover lg:object-contain"
                          />
                        </button>
                      ) : null
                    )
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm font-semibold text-[#7d5248]">
                      No image available
                    </div>
                  )}

                  {data.item.images.length > 0 && (
                    <button
                      type="button"
                      onClick={openZoomPreview}
                      aria-label="Zoom to original resolution"
                      className="pointer-events-auto absolute right-3 top-3 z-10 inline-flex cursor-pointer items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-[#f9e1a0] backdrop-blur-xs transition hover:bg-black/80 hover:text-white"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="h-3.5 w-3.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <circle cx="11" cy="11" r="7" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        <line x1="11" y1="8" x2="11" y2="14" />
                        <line x1="8" y1="11" x2="14" y2="11" />
                      </svg>
                      <span>Zoom</span>
                    </button>
                  )}

                  {data.item.images.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="Previous image"
                        onClick={() =>
                          selectGalleryImage(
                            (activeIdx - 1 + data.item.images.length) %
                              data.item.images.length
                          )
                        }
                        className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition hover:bg-black/75"
                      >
                        &lsaquo;
                      </button>
                      <button
                        type="button"
                        aria-label="Next image"
                        onClick={() =>
                          selectGalleryImage(
                            (activeIdx + 1) % data.item.images.length
                          )
                        }
                        className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition hover:bg-black/75"
                      >
                        &rsaquo;
                      </button>

                      <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 backdrop-blur-xs">
                        {data.item.images.map((imgUrl, idx) => (
                          <button
                            key={`detail-dot-${imgUrl}-${idx}`}
                            type="button"
                            aria-label={`View photo ${idx + 1}`}
                            onClick={() => selectGalleryImage(idx)}
                            className={`h-2.5 cursor-pointer rounded-full transition-all ${
                              idx === activeIdx
                                ? "w-5 bg-[#f6cf6e]"
                                : "w-2.5 bg-white/55 hover:bg-white/85"
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Thumbnail Strip (160px lightweight thumbnails) */}
                {data.item.images.length > 1 && (
                  <div className="flex items-center justify-center gap-2.5 border-t border-[#d4a13e]/35 bg-[#fff8e6] px-4 py-3">
                    {data.item.images.map((imgUrl, idx) => (
                      <button
                        key={`thumb-${imgUrl}-${idx}`}
                        type="button"
                        onClick={() => selectGalleryImage(idx)}
                        className={`relative h-14 w-14 cursor-pointer overflow-hidden rounded-xl border-2 transition ${
                          idx === activeIdx
                            ? "border-[#b67b16] ring-2 ring-[#eab949]/40"
                            : "border-transparent opacity-70 hover:opacity-100"
                        }`}
                      >
                        <OptimizedImage
                          src={imgUrl}
                          alt={`${data.item.title} thumbnail ${idx + 1}`}
                          preset="thumbnail"
                          version={data.item.updated_at}
                          fill
                          loading="lazy"
                          sizes="56px"
                          className="object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Details Column */}
              <div className="flex flex-col justify-between space-y-6 p-5 sm:p-8">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-block rounded-full bg-[#5a1414]/10 px-3 py-1 text-xs font-bold text-[#5a1414]">
                      {data.item.category_name}
                    </span>
                    <Link
                      href={`/shop/${data.shop.slug}`}
                      className="text-xs font-semibold text-[#754d46] hover:text-[#43060b] hover:underline"
                    >
                      {data.shop.shop_name}
                    </Link>
                  </div>

                  <h1 className="font-display text-2xl font-bold text-[#43060b] sm:text-3xl">
                    {data.item.title}
                  </h1>

                  {data.item.description && (
                    <p className="text-sm leading-relaxed text-[#5c2c28] sm:text-base">
                      {data.item.description}
                    </p>
                  )}
                </div>

                {/* Responsive Actions:
                    - Small/medium (<lg): Share & Save in symmetrical 50/50 row ABOVE Enquire
                    - Large (lg+): Enquire on LEFT, Share & Save on RIGHT */}
                <div className="flex flex-col-reverse gap-3 border-t border-[#d4a13e]/35 pt-5 lg:flex-row lg:items-center lg:justify-between">
                  <a
                    href={buildWhatsappEnquiryUrl(data)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#168a44] px-6 py-3.5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(22,138,68,0.3)] transition hover:bg-[#127338] active:scale-[0.99] lg:w-auto sm:text-base"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5 shrink-0 fill-current"
                      aria-hidden="true"
                    >
                      <path d="M12.04 2a9.9 9.9 0 0 0-8.48 15.02L2.5 22l5.12-1.34A9.9 9.9 0 1 0 12.04 2Zm0 18.06a8.12 8.12 0 0 1-4.14-1.13l-.3-.18-3.04.8.81-2.96-.2-.31a8.13 8.13 0 1 1 6.87 3.78Zm4.46-6.08c-.24-.12-1.45-.72-1.67-.8-.22-.08-.39-.12-.55.12-.16.25-.63.8-.78.96-.14.16-.29.18-.53.06a6.66 6.66 0 0 1-1.96-1.21 7.3 7.3 0 0 1-1.36-1.69c-.14-.24-.02-.38.1-.5.11-.11.25-.29.37-.43.12-.14.16-.24.25-.41.08-.16.04-.31-.02-.43-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47c-.16 0-.43.06-.66.31-.22.25-.86.84-.86 2.04 0 1.21.88 2.37 1 2.54.12.16 1.73 2.64 4.18 3.7.58.25 1.04.4 1.39.51.59.19 1.12.16 1.54.1.47-.07 1.45-.59 1.65-1.16.21-.57.21-1.06.15-1.16-.06-.1-.23-.16-.47-.29Z" />
                    </svg>
                    <span>Enquire</span>
                  </a>

                  <div className="grid w-full grid-cols-2 gap-3 lg:flex lg:w-auto lg:items-center lg:gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShareFeedback(null);
                        setOthersExpanded(false);
                        setShareOpen(true);
                      }}
                      aria-label="Share this jewellery design"
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#c78f28]/60 bg-[#fffdf7] px-4 py-3 text-sm font-semibold text-[#43060b] shadow-xs transition hover:border-[#b67b16] hover:bg-[#faecc8] lg:w-auto"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="h-4 w-4 shrink-0"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <circle cx="18" cy="5" r="3" />
                        <circle cx="6" cy="12" r="3" />
                        <circle cx="18" cy="19" r="3" />
                        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                        <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                      </svg>
                      <span>Share</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleSave}
                      aria-pressed={isSaved}
                      aria-label={
                        isSaved
                          ? "Remove from saved designs"
                          : "Save design to this device"
                      }
                      className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold shadow-xs transition lg:w-auto ${
                        isSaved
                          ? "border-rose-400 bg-rose-50 text-rose-700 hover:bg-rose-100"
                          : "border-[#c78f28]/60 bg-[#fffdf7] text-[#43060b] hover:border-[#b67b16] hover:bg-[#faecc8]"
                      }`}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className={`h-4 w-4 shrink-0 transition-transform ${
                          isSaved
                            ? "scale-110 fill-rose-600 text-rose-600"
                            : "fill-none text-[#5a1414]"
                        }`}
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                      </svg>
                      <span>{isSaved ? "Saved" : "Save"}</span>
                    </button>
                  </div>
                </div>
              </div>
            </article>

            {/* Other Items in the Same Category (Horizontal Swipable Carousel Cards) */}
            {data.relatedItems.length > 0 && (
              <section
                aria-labelledby="related-category-heading"
                className="space-y-4 px-4 sm:px-8 lg:px-0"
              >
                <div className="flex items-center justify-between gap-4">
                  <h2
                    id="related-category-heading"
                    className="font-display text-xl font-bold tracking-wide sm:text-2xl gold-gradient-text"
                  >
                    More in {data.item.category_name}
                  </h2>
                  <Link
                    href={`/shop/${data.shop.slug}`}
                    className="text-xs font-semibold text-[#f3cf74] hover:text-white sm:text-sm"
                  >
                    View all &rarr;
                  </Link>
                </div>

                <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {data.relatedItems.map((other) => (
                    <ShowroomItemCard
                      key={other.id}
                      item={other}
                      shopSlug={data.shop.slug}
                      className="w-[76vw] max-w-[290px] shrink-0 snap-start sm:w-[280px]"
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* High-Resolution Original Zoom & Pan Preview */}
      {previewOpen && data && data.item.images.length > 0 && (
        <FullscreenZoomPreview
          images={data.item.images}
          title={data.item.title}
          activeIdx={activeIdx}
          version={data.item.updated_at}
          onSelectIndex={selectGalleryImage}
          onClose={closeZoomPreview}
        />
      )}

      {/* Centered Share Modal on Top */}
      {shareOpen && data && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-modal-title"
          onClick={() => setShareOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#e0ac43]/50 bg-[#1c0205] p-6 text-[#fdf2d6] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#e0ac43]/20 pb-3.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#e8be5a]">
                  Share Design
                </p>
                <h2
                  id="share-modal-title"
                  className="font-display text-lg font-bold text-white"
                >
                  {data.item.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShareOpen(false)}
                aria-label="Close share dialog"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/5 text-stone-300 transition hover:border-[#e0ac43]/60 hover:text-white"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              {/* WhatsApp */}
              <button
                type="button"
                onClick={handleShareWhatsapp}
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/50 px-3 py-4 text-xs font-bold text-emerald-100 transition hover:bg-emerald-900/60"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-6 w-6 fill-[#25D366]"
                  aria-hidden="true"
                >
                  <path d="M12.04 2a9.9 9.9 0 0 0-8.48 15.02L2.5 22l5.12-1.34A9.9 9.9 0 1 0 12.04 2Zm0 18.06a8.12 8.12 0 0 1-4.14-1.13l-.3-.18-3.04.8.81-2.96-.2-.31a8.13 8.13 0 1 1 6.87 3.78Zm4.46-6.08c-.24-.12-1.45-.72-1.67-.8-.22-.08-.39-.12-.55.12-.16.25-.63.8-.78.96-.14.16-.29.18-.53.06a6.66 6.66 0 0 1-1.96-1.21 7.3 7.3 0 0 1-1.36-1.69c-.14-.24-.02-.38.1-.5.11-.11.25-.29.37-.43.12-.14.16-.24.25-.41.08-.16.04-.31-.02-.43-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47c-.16 0-.43.06-.66.31-.22.25-.86.84-.86 2.04 0 1.21.88 2.37 1 2.54.12.16 1.73 2.64 4.18 3.7.58.25 1.04.4 1.39.51.59.19 1.12.16 1.54.1.47-.07 1.45-.59 1.65-1.16.21-.57.21-1.06.15-1.16-.06-.1-.23-.16-.47-.29Z" />
                </svg>
                <span>WhatsApp</span>
              </button>

              {/* Instagram */}
              <button
                type="button"
                onClick={() => void handleShareInstagram()}
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-pink-500/35 bg-pink-950/45 px-3 py-4 text-xs font-bold text-pink-100 transition hover:bg-pink-900/55"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-6 w-6 text-pink-400"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="2" y="2" width="20" height="20" rx="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
                <span>Instagram</span>
              </button>

              {/* Others */}
              <button
                type="button"
                onClick={() => void handleShareOthers()}
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-[#e0ac43]/45 bg-[#2a0408] px-3 py-4 text-xs font-bold text-[#f9e1a0] transition hover:bg-[#3a070c]"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-6 w-6 text-[#eab949]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="1" />
                  <circle cx="19" cy="12" r="1" />
                  <circle cx="5" cy="12" r="1" />
                </svg>
                <span>Others</span>
              </button>
            </div>

            {othersExpanded && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 border-t border-[#e0ac43]/20 pt-4">
                <a
                  href={`https://t.me/share/url?url=${encodeURIComponent(
                    getItemUrl(data)
                  )}&text=${encodeURIComponent(
                    `${data.item.title} — ${data.shop.shop_name}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-950/60 px-3.5 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-900/70"
                >
                  <span>Telegram</span>
                </a>

                <a
                  href={`mailto:?subject=${encodeURIComponent(
                    `${data.item.title} — ${data.shop.shop_name}`
                  )}&body=${encodeURIComponent(
                    `Check out "${data.item.title}" on Gold Showroom:\n${getItemUrl(
                      data
                    )}`
                  )}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-stone-100 hover:bg-white/20"
                >
                  <span>Email</span>
                </a>

                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#e0ac43]/45 bg-[#2a0408] px-3.5 py-2 text-xs font-semibold text-[#f9e1a0] hover:bg-[#3a070c]"
                >
                  <span>Copy Link</span>
                </button>
              </div>
            )}

            {shareFeedback && (
              <p
                role="status"
                className="mt-3 text-center text-xs font-semibold text-emerald-300"
              >
                {shareFeedback}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
