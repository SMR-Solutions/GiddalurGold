import type { Metadata, Viewport } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { PwaManager } from "@/components/PwaManager";
import { publicEnv } from "@/lib/env";
import "./globals.css";

const playfair = Playfair_Display({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.siteUrl),
  title: {
    default: "Gold Showroom — Digital Jewellery Showrooms & Today's Gold Rates",
    template: "%s | Gold Showroom",
  },
  description:
    "Gold Showroom (GoldShowroom) — Explore digital jewellery showrooms from local gold shops, check today's 24K gold and silver rates, save designs, and enquire on WhatsApp.",
  applicationName: "Gold Showroom",
  keywords: [
    "Gold Showroom",
    "GoldShowroom",
    "gold showroom",
    "goldshowroom",
    "goldshowroom app",
    "Gold Showroom app",
    "Gold",
    "Showroom",
    "digital jewellery showroom",
    "local jewellery shops",
    "gold shops",
    "today gold rate",
    "24K gold rate today",
    "silver rate today",
    "jewellery designs",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: publicEnv.siteUrl,
    siteName: "Gold Showroom",
    locale: "en_IN",
    title: "Gold Showroom — Digital Jewellery Showrooms & Today's Gold Rates",
    description:
      "Discover jewellery designs from local gold shops, check today's live 24K gold and silver rates, and enquire directly via WhatsApp.",
    images: [
      {
        url: "/icons/icon-512x512.png",
        width: 512,
        height: 512,
        alt: "Gold Showroom",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "Gold Showroom — Digital Jewellery Showrooms & Today's Gold Rates",
    description:
      "Explore local gold shops, check today's gold & silver rates, and enquire via WhatsApp on Gold Showroom.",
    images: ["/icons/icon-512x512.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/icons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    title: "Gold Showroom",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#3b0005",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${plusJakarta.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#220105] text-[#fdf2d6] font-sans">
        <PwaManager />
        {children}
      </body>
    </html>
  );
}
