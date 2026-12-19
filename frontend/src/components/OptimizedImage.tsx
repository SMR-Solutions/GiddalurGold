"use client";

import Image, { type ImageLoader, type ImageProps } from "next/image";
import { useState } from "react";
import {
  getImageKitResponsiveUrl,
  isImageKitUrl,
  type ImageKitPreset,
} from "@/lib/imagekit";

interface OptimizedImageProps
  extends Omit<ImageProps, "src" | "unoptimized" | "placeholder" | "loader"> {
  src: string;
  preset: ImageKitPreset;
  version?: string | number | null;
  skeletonClassName?: string;
}

function OptimizedImageInner({
  src,
  alt,
  preset,
  version,
  className = "",
  skeletonClassName = "bg-[#e7d199]/35",
  loading,
  priority,
  onLoad,
  ...rest
}: OptimizedImageProps) {
  const [loaded, setLoaded] = useState(false);
  const isImageKit = isImageKitUrl(src);
  const useDirectOriginal = !isImageKit || preset === "original";

  const imageKitLoader: ImageLoader | undefined = useDirectOriginal
    ? undefined
    : ({ src: rawSrc, width }) =>
        getImageKitResponsiveUrl(rawSrc, width, preset, version);

  const resolvedSrc = useDirectOriginal
    ? getImageKitResponsiveUrl(src, 0, "original", version)
    : src;

  return (
    <>
      {!loaded && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 animate-pulse ${skeletonClassName}`}
        />
      )}
      <Image
        {...rest}
        src={resolvedSrc}
        alt={alt}
        loader={imageKitLoader}
        unoptimized={useDirectOriginal}
        priority={priority}
        loading={priority ? undefined : loading ?? "lazy"}
        onLoad={(e) => {
          setLoaded(true);
          onLoad?.(e);
        }}
        className={`${className} transition-opacity duration-300 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </>
  );
}

/**
 * Generates responsive ImageKit srcSet variants directly from ImageKit CDN
 * based on rendered dimensions and DPR (no duplicate Next.js optimization),
 * with a skeleton placeholder until loaded.
 */
export function OptimizedImage(props: OptimizedImageProps) {
  const key = `${props.src}-${props.preset}-${props.version ?? ""}`;
  return <OptimizedImageInner key={key} {...props} />;
}
