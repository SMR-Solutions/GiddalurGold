export const publicEnv = {
  apiBaseUrl: (
    process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5005/api"
  ).replace(/\/+$/, ""),
  siteUrl: (
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3005"
  ).replace(/\/+$/, ""),
  imagekitUrlEndpoint: process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT ?? "",
  supportWhatsapp: (
    process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || "916281975993"
  ).replace(/\D/g, ""),
  adminEmail: (process.env.NEXT_PUBLIC_ADMIN_EMAIL ?? "giddalurgold@gmail.com")
    .trim()
    .toLowerCase(),
} as const;
