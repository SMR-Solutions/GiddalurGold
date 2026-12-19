export type ImageKitPreset =
  | "category"
  | "listing"
  | "detail"
  | "thumbnail"
  | "preview"
  | "shop"
  | "original";

const PRESET_LIMITS: Record<
  Exclude<ImageKitPreset, "original">,
  { defaultWidth: number; maxWidth: number; quality: number }
> = {
  thumbnail: { defaultWidth: 120, maxWidth: 240, quality: 84 },
  category: { defaultWidth: 300, maxWidth: 600, quality: 88 },
  shop: { defaultWidth: 300, maxWidth: 600, quality: 88 },
  listing: { defaultWidth: 400, maxWidth: 1200, quality: 88 },
  detail: { defaultWidth: 800, maxWidth: 1600, quality: 90 },
  preview: { defaultWidth: 1600, maxWidth: 1600, quality: 92 },
};

export function isImageKitUrl(src: string): boolean {
  return src.startsWith("https://ik.imagekit.io/") || src.includes(".imagekit.io/");
}

function toVersionToken(version?: string | number | null): string | null {
  if (version === null || version === undefined || version === "") {
    return null;
  }
  if (typeof version === "number") {
    return String(version);
  }
  const timestamp = Date.parse(version);
  return Number.isFinite(timestamp)
    ? String(timestamp)
    : encodeURIComponent(version);
}

/**
 * Builds an ImageKit URL for a given target width and craftsmanship preset.
 * Uses `c-at_max` so ImageKit never upscales beyond the original image dimensions,
 * and `f-auto` for WebP/AVIF delivery.
 */
export function getImageKitResponsiveUrl(
  src: string,
  width: number,
  preset: ImageKitPreset,
  version?: string | number | null
): string {
  if (!src || !isImageKitUrl(src)) {
    return src;
  }

  try {
    const parsed = new URL(src);
    const versionToken = toVersionToken(version);

    if (preset === "original") {
      if (versionToken && !parsed.searchParams.has("v")) {
        parsed.searchParams.set("v", versionToken);
      }
      return parsed.toString();
    }

    const config = PRESET_LIMITS[preset];
    const targetWidth = Math.min(Math.max(width, 64), config.maxWidth);

    if (!parsed.searchParams.has("tr")) {
      parsed.searchParams.set(
        "tr",
        `w-${targetWidth},c-at_max,f-auto,q-${config.quality}`
      );
    }

    if (versionToken && !parsed.searchParams.has("v")) {
      parsed.searchParams.set("v", versionToken);
    }

    return parsed.toString();
  } catch {
    return src;
  }
}

export function getOptimizedImageUrl(
  src: string,
  preset: ImageKitPreset,
  version?: string | number | null
): string {
  if (preset === "original") {
    return getImageKitResponsiveUrl(src, 0, "original", version);
  }
  return getImageKitResponsiveUrl(
    src,
    PRESET_LIMITS[preset].defaultWidth,
    preset,
    version
  );
}

/**
 * Returns a JPEG Open Graph image URL so WhatsApp/Telegram/social crawlers
 * render the jewellery/shop thumbnail reliably.
 */
export function getOpenGraphImageUrl(
  src: string | null | undefined,
  version?: string | number | null
): string | null {
  if (!src) return null;
  if (!isImageKitUrl(src)) return src;

  try {
    const parsed = new URL(src);
    parsed.searchParams.set("tr", "w-800,h-800,c-at_max,f-jpg,q-88");
    const versionToken = toVersionToken(version);
    if (versionToken) {
      parsed.searchParams.set("v", versionToken);
    }
    return parsed.toString();
  } catch {
    return src;
  }
}
