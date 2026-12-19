"use client";

import { useEffect, useRef, useState } from "react";
import { OptimizedImage } from "./OptimizedImage";

interface FullscreenZoomPreviewProps {
  images: string[];
  title: string;
  activeIdx: number;
  version?: string | number | null;
  onSelectIndex: (idx: number) => void;
  onClose: () => void;
}

export function FullscreenZoomPreview({
  images,
  title,
  activeIdx,
  version,
  onSelectIndex,
  onClose,
}: FullscreenZoomPreviewProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const applyZoom = (nextZoom: number) => {
    const clamped = Math.min(4, Math.max(1, Number(nextZoom.toFixed(2))));
    setZoom(clamped);
    if (clamped === 1) {
      setPan({ x: 0, y: 0 });
    }
  };

  const handleImageChange = (nextIdx: number) => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    onSelectIndex(nextIdx);
  };

  const activeUrl = images[activeIdx];
  if (!activeUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Original resolution jewellery preview"
      onClick={onClose}
    >
      {/* Top Toolbar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-20 flex items-center justify-between gap-3 border-b border-white/10 bg-black/70 px-4 py-3 sm:px-6"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-white">{title}</p>
          <p className="text-[11px] text-[#f6cf6e]">
            {zoom > 1
              ? `Original Resolution · ${Math.round(zoom * 100)}% (drag to inspect)`
              : "Original Resolution · Tap image or + to zoom"}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => applyZoom(zoom - 0.5)}
            disabled={zoom <= 1}
            aria-label="Zoom out"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-white/10 text-sm font-bold hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            &minus;
          </button>
          <span className="min-w-[3.2rem] text-center text-xs font-semibold tabular-nums text-stone-200">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => applyZoom(zoom + 0.5)}
            disabled={zoom >= 4}
            aria-label="Zoom in"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-white/10 text-sm font-bold hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            +
          </button>

          {zoom > 1 && (
            <button
              type="button"
              onClick={() => applyZoom(1)}
              className="cursor-pointer rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/20"
            >
              Reset
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="ml-1 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-white/10 text-sm font-bold hover:bg-white/25"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Interactive Zoomable Viewport */}
      <div
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => {
          e.preventDefault();
          applyZoom(zoom + (e.deltaY < 0 ? 0.35 : -0.35));
        }}
        onPointerDown={(e) => {
          dragStartRef.current = {
            clientX: e.clientX,
            clientY: e.clientY,
            originX: pan.x,
            originY: pan.y,
            moved: false,
          };
          if (zoom > 1) {
            setIsDragging(true);
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }
        }}
        onPointerMove={(e) => {
          const start = dragStartRef.current;
          if (!start || zoom <= 1) return;
          const dx = e.clientX - start.clientX;
          const dy = e.clientY - start.clientY;
          if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
            start.moved = true;
          }
          const maxPan = 280 * (zoom - 1);
          setPan({
            x: Math.max(-maxPan, Math.min(maxPan, start.originX + dx)),
            y: Math.max(-maxPan, Math.min(maxPan, start.originY + dy)),
          });
        }}
        onPointerUp={(e) => {
          const start = dragStartRef.current;
          setIsDragging(false);
          if (start && !start.moved) {
            applyZoom(zoom > 1 ? 1 : 2.5);
          }
          dragStartRef.current = null;
          if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) {
            (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
          }
        }}
        className={`relative flex-1 overflow-hidden select-none touch-none ${
          zoom > 1
            ? isDragging
              ? "cursor-grabbing"
              : "cursor-grab"
            : "cursor-zoom-in"
        }`}
      >
        <div
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
          className={`relative h-full w-full ${
            isDragging ? "" : "transition-transform duration-200 ease-out"
          }`}
        >
          <OptimizedImage
            src={activeUrl}
            alt={`${title} original resolution`}
            preset="original"
            version={version}
            fill
            priority
            sizes="100vw"
            skeletonClassName="bg-stone-900"
            className="pointer-events-none object-contain p-3 sm:p-6"
          />
        </div>

        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous image"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                handleImageChange(
                  (activeIdx - 1 + images.length) % images.length
                );
              }}
              className="absolute left-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/65 text-xl text-white hover:bg-black/90"
            >
              &lsaquo;
            </button>
            <button
              type="button"
              aria-label="Next image"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                handleImageChange((activeIdx + 1) % images.length);
              }}
              className="absolute right-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/65 text-xl text-white hover:bg-black/90"
            >
              &rsaquo;
            </button>
          </>
        )}
      </div>
    </div>
  );
}
