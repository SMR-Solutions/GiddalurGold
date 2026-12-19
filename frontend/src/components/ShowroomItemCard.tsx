"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PublicShowroomItem } from "@/lib/api";
import { OptimizedImage } from "./OptimizedImage";

export function ShowroomItemCard({
  item,
  shopSlug,
  eager = false,
  className = "",
}: {
  item: PublicShowroomItem;
  shopSlug: string;
  eager?: boolean;
  className?: string;
}) {
  const cardRef = useRef<HTMLAnchorElement | null>(null);
  const [gallery, setGallery] = useState<{
    activeIdx: number;
    loadedIndices: number[];
  }>({ activeIdx: 0, loadedIndices: [0] });
  const { activeIdx, loadedIndices } = gallery;
  const [isVisible, setIsVisible] = useState(eager);
  const [isPaused, setIsPaused] = useState(false);
  const imageCount = item.images.length;

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        setIsVisible(entries[0]?.isIntersecting ?? false);
      },
      { rootMargin: "120px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Advance active slide only when card is visible and not paused
  useEffect(() => {
    if (imageCount <= 1 || isPaused || !isVisible) return;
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
    }, 3200);
    return () => window.clearInterval(timer);
  }, [imageCount, isPaused, isVisible]);

  const selectImage = (idx: number) => {
    setGallery((prev) => ({
      activeIdx: idx,
      loadedIndices: prev.loadedIndices.includes(idx)
        ? prev.loadedIndices
        : [...prev.loadedIndices, idx],
    }));
  };

  return (
    <Link
      ref={cardRef}
      href={`/shop/${shopSlug}/items/${item.id}`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
      className={`ivory-card group flex flex-col overflow-hidden rounded-2xl transition-transform duration-200 hover:-translate-y-0.5 ${className}`}
    >
      <div className="relative aspect-square w-full overflow-hidden bg-[#2a0408]/10 sm:aspect-auto sm:h-52 lg:h-56">
        {imageCount > 0 ? (
          item.images.map((imgUrl, idx) =>
            loadedIndices.includes(idx) ? (
              <div
                key={`${item.id}-${imgUrl}-${idx}`}
                aria-hidden={idx !== activeIdx}
                className={`absolute inset-0 transition-all duration-700 ${
                  idx === activeIdx
                    ? "z-[1] scale-100 opacity-100 group-hover:scale-[1.03]"
                    : "pointer-events-none z-0 scale-105 opacity-0"
                }`}
              >
                <OptimizedImage
                  src={imgUrl}
                  alt={`${item.title} photo ${idx + 1}`}
                  preset="listing"
                  version={item.updated_at}
                  fill
                  priority={eager && idx === 0}
                  loading={eager && idx === 0 ? "eager" : "lazy"}
                  sizes="(max-width: 640px) 46vw, (max-width: 1024px) 46vw, 310px"
                  className="object-cover"
                />
              </div>
            ) : null
          )
        ) : (
          <div className="flex h-full items-center justify-center text-xs font-semibold text-[#7d5248]">
            No image
          </div>
        )}

        {imageCount > 1 && (
          <div className="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 backdrop-blur-xs sm:bottom-2.5 sm:gap-1.5 sm:px-2.5 sm:py-1">
            {item.images.map((imgUrl, idx) => (
              <button
                key={`${item.id}-dot-${imgUrl}-${idx}`}
                type="button"
                aria-label={`Show image ${idx + 1}`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  selectImage(idx);
                }}
                className={`h-1.5 cursor-pointer rounded-full transition-all sm:h-2 ${
                  idx === activeIdx
                    ? "w-3.5 bg-[#f6cf6e] sm:w-4"
                    : "w-1.5 bg-white/55 hover:bg-white/85 sm:w-2"
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-2.5 sm:p-4">
        <span className="w-fit rounded-full bg-[#5a1414]/10 px-2 py-0.5 text-[10px] font-bold text-[#5a1414] sm:px-2.5 sm:text-[11px]">
          {item.category_name}
        </span>
        <h2 className="mt-1.5 line-clamp-2 text-sm font-bold text-[#43060b] transition-colors group-hover:text-[#7a1118] sm:mt-2 sm:text-base">
          {item.title}
        </h2>
        {item.description && (
          <p className="mt-1 line-clamp-2 text-[11px] text-[#6d4540] sm:text-xs">
            {item.description}
          </p>
        )}
      </div>
    </Link>
  );
}
