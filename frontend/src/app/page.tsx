import Image from "next/image";
import { Footer } from "@/components/Footer";
import { HomeOwnerButton } from "@/components/HomeOwnerButton";
import { InstallAppButton } from "@/components/InstallAppButton";
import { JoinedShopsSection } from "@/components/JoinedShopsSection";
import { SavedItemsButton } from "@/components/SavedItemsButton";
import { TodayRatesSection } from "@/components/TodayRatesSection";
import { publicEnv } from "@/lib/env";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Giddalur Gold",
  alternateName: ["Gid Gold", "giddalurgold", "Giddalur Gold App"],
  url: publicEnv.siteUrl,
  applicationCategory: "ShoppingApplication",
  operatingSystem: "All",
  description:
    "Explore digital jewellery showrooms from local gold shops in Giddalur, check today's 24K gold and silver rates, save your favourite jewellery designs, and enquire on WhatsApp.",
  areaServed: {
    "@type": "City",
    name: "Giddalur",
  },
};

export default function Home() {
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Subtle decorative corner filigree */}
      <div
        className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full border border-[#e7ba59]/15 bg-[radial-gradient(circle,rgba(231,186,89,0.12)_0%,transparent_70%)] sm:h-80 sm:w-80"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border border-[#e7ba59]/15 bg-[radial-gradient(circle,rgba(231,186,89,0.12)_0%,transparent_70%)] sm:h-80 sm:w-80"
        aria-hidden="true"
      />

      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center px-4 py-7 sm:px-8 sm:py-10 lg:py-12">
        {/* Top Row: Owner Dashboard (when signed in), Download App centered, Saved Heart on right */}
        <div className="mb-3 grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="justify-self-start">
            <HomeOwnerButton />
          </div>
          <div className="justify-self-center">
            <InstallAppButton />
          </div>
          <div className="justify-self-end">
            <SavedItemsButton />
          </div>
        </div>

        {/* Brand Header */}
        <header className="mb-6 flex w-full max-w-2xl flex-col items-center text-center">
          <div className="flex items-center justify-center gap-4 sm:gap-6">
            <div className="relative h-20 w-20 shrink-0 sm:h-24 sm:w-24">
              <Image
                src="/icons/brand-logo.png"
                alt="Giddalur Gold app icon"
                fill
                unoptimized
                sizes="(max-width: 640px) 80px, 96px"
                className="object-contain drop-shadow-[0_6px_18px_rgba(244,196,79,0.3)]"
                priority
              />
            </div>

            <div
              className="h-16 w-[1.5px] bg-gradient-to-b from-transparent via-[#f0c663]/85 to-transparent sm:h-20"
              aria-hidden="true"
            />

            <div className="text-left">
              <h1 className="font-display text-3xl font-bold leading-[1.02] tracking-tight sm:text-5xl gold-gradient-text drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
                Giddalur
                <span className="block">Gold</span>
              </h1>
            </div>
          </div>

          {/* Tagline */}
          <p className="mt-3.5 flex items-center justify-center gap-2.5 text-xs font-medium tracking-wide text-[#f6dd9c] sm:text-sm">
            <span className="h-[1px] w-5 bg-[#e6b650]/70 sm:w-8" aria-hidden="true" />
            <span>Together for a Golden Community</span>
            <span className="h-[1px] w-5 bg-[#e6b650]/70 sm:w-8" aria-hidden="true" />
          </p>
        </header>

        {/* Live Date + Today's Rates */}
        <div className="w-full max-w-2xl lg:max-w-3xl">
          <TodayRatesSection />
        </div>

        {/* Joined Gold Shops */}
        <div className="mt-8 w-full sm:mt-10">
          <JoinedShopsSection />
        </div>
      </main>

      <Footer />
    </div>
  );
}
