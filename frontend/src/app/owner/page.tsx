"use client";

import Link from "next/link";
import { useState } from "react";
import { OptimizedImage } from "@/components/OptimizedImage";
import { OwnerShell } from "@/components/OwnerShell";

export default function OwnerDashboardPage() {
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);

  const handleCopyLink = async (slug: string) => {
    setCopyMessage(null);
    setCopyError(null);
    const fullUrl = `${window.location.origin}/shop/${slug}`;

    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopyMessage("Showroom link copied to clipboard!");
      window.setTimeout(() => setCopyMessage(null), 3000);
    } catch {
      setCopyError(`Copy failed. Share this URL: ${fullUrl}`);
    }
  };

  const handleAddWhatsappStatus = async (
    slug: string,
    shopName: string,
    whatsappNumber: string
  ) => {
    setCopyMessage(null);
    setCopyError(null);
    const fullUrl = `${window.location.origin}/shop/${slug}`;
    const statusText = `${shopName} — Explore our latest jewellery designs on Giddalur Gold:\n${fullUrl}`;
    const cleanPhone = whatsappNumber.replace(/\D/g, "");
    const whatsappUrl = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(statusText)}`
      : `https://wa.me/?text=${encodeURIComponent(statusText)}`;

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");

    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopyMessage(
        "Opened WhatsApp and copied your showroom link — forward or paste it to My Status!"
      );
      window.setTimeout(() => setCopyMessage(null), 4000);
    } catch {
      // Ignore clipboard failure if WhatsApp already opened
    }
  };

  return (
    <OwnerShell>
      {({ account }) => (
        <div className="space-y-6">
          {/* Shop Profile Photo + Shop Name */}
          <section className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:text-left">
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#e8be5a]/80 bg-[#2a0408] shadow-[0_8px_24px_rgba(0,0,0,0.45)] sm:h-36 sm:w-36">
              {account.shop.photo_url ? (
                <OptimizedImage
                  src={account.shop.photo_url}
                  alt={account.shop.shop_name}
                  preset="shop"
                  version={account.shop.updated_at}
                  fill
                  priority
                  sizes="(max-width: 640px) 112px, 144px"
                  className="object-cover"
                />
              ) : (
                <span className="font-display text-3xl font-bold gold-gradient-text sm:text-4xl">
                  {account.shop.shop_name
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() ?? "")
                    .join("") || "GG"}
                </span>
              )}
            </div>

            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#e8be5a]">
                Your Showroom
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold tracking-wide sm:text-3xl gold-gradient-text">
                {account.shop.shop_name}
              </h1>
            </div>
          </section>

          {/* Showroom Action Buttons */}
          <section className="flex flex-col items-center gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-start">
            <div className="flex flex-col items-center gap-2.5 sm:items-start">
              <button
                type="button"
                onClick={() => void handleCopyLink(account.shop.slug)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#e0ac43]/50 bg-[#2a0408]/60 px-4 py-2.5 text-sm font-semibold text-[#fdf2d6] transition hover:border-[#f4cd71] hover:bg-[#3a070c]"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 shrink-0 text-[#eab949]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="9" y="9" width="13" height="13" rx="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
                <span>Copy Showroom Link</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void handleAddWhatsappStatus(
                    account.shop.slug,
                    account.shop.shop_name,
                    account.shop.whatsapp_number
                  )
                }
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#168a44] px-4 py-2.5 text-sm font-bold text-white shadow-[0_6px_16px_rgba(22,138,68,0.28)] transition hover:bg-[#127338]"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 shrink-0 fill-current"
                  aria-hidden="true"
                >
                  <path d="M12.04 2a9.9 9.9 0 0 0-8.48 15.02L2.5 22l5.12-1.34A9.9 9.9 0 1 0 12.04 2Zm0 18.06a8.12 8.12 0 0 1-4.14-1.13l-.3-.18-3.04.8.81-2.96-.2-.31a8.13 8.13 0 1 1 6.87 3.78Zm4.46-6.08c-.24-.12-1.45-.72-1.67-.8-.22-.08-.39-.12-.55.12-.16.25-.63.8-.78.96-.14.16-.29.18-.53.06a6.66 6.66 0 0 1-1.96-1.21 7.3 7.3 0 0 1-1.36-1.69c-.14-.24-.02-.38.1-.5.11-.11.25-.29.37-.43.12-.14.16-.24.25-.41.08-.16.04-.31-.02-.43-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47c-.16 0-.43.06-.66.31-.22.25-.86.84-.86 2.04 0 1.21.88 2.37 1 2.54.12.16 1.73 2.64 4.18 3.7.58.25 1.04.4 1.39.51.59.19 1.12.16 1.54.1.47-.07 1.45-.59 1.65-1.16.21-.57.21-1.06.15-1.16-.06-.1-.23-.16-.47-.29Z" />
                </svg>
                <span>Add WhatsApp Status</span>
              </button>
            </div>

            <Link
              href={`/shop/${account.shop.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[linear-gradient(180deg,#f2cd74_0%,#d7a23b_100%)] px-4 py-2.5 text-sm font-bold text-[#2b0407] shadow-[0_6px_16px_rgba(0,0,0,0.35)] transition hover:brightness-105"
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
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
              <span>View Showroom</span>
            </Link>
          </section>

          {copyMessage && (
            <div
              role="status"
              className="rounded-xl border border-emerald-400/40 bg-emerald-950/60 px-4 py-2.5 text-xs font-medium text-emerald-100 sm:text-sm"
            >
              {copyMessage}
            </div>
          )}

          {copyError && (
            <div
              role="alert"
              className="rounded-xl border border-amber-400/40 bg-amber-950/60 px-4 py-2.5 text-xs font-medium text-amber-100 sm:text-sm"
            >
              {copyError}
            </div>
          )}

          {/* Primary Dashboard Cards */}
          <section
            aria-label="Manage showroom"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6"
          >
            {/* Categories Card */}
            <Link
              href="/owner/categories"
              className="ivory-card group flex flex-col items-center justify-center rounded-2xl px-6 py-10 text-center transition-transform duration-150 hover:-translate-y-0.5 sm:py-14"
            >
              <div className="flex h-12 w-12 items-center justify-center text-[#b07618] transition-transform group-hover:scale-105">
                <svg
                  viewBox="0 0 24 24"
                  className="h-10 w-10"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
                  <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
                  <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
                  <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
                </svg>
              </div>
              <h2 className="mt-3 text-xl font-bold tracking-tight text-[#43060b] sm:text-2xl">
                Categories
              </h2>
              <p className="mt-1 text-sm text-[#6d4540]">Manage categories</p>
            </Link>

            {/* Items Card */}
            <Link
              href="/owner/items"
              className="ivory-card group flex flex-col items-center justify-center rounded-2xl px-6 py-10 text-center transition-transform duration-150 hover:-translate-y-0.5 sm:py-14"
            >
              <div className="flex h-12 w-12 items-center justify-center text-[#b07618] transition-transform group-hover:scale-105">
                <svg
                  viewBox="0 0 24 24"
                  className="h-10 w-10"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polygon points="6 4 18 4 22 9.5 12 21 2 9.5 6 4" />
                  <line x1="2" y1="9.5" x2="22" y2="9.5" />
                  <polyline points="6 4 9 9.5 12 21" />
                  <polyline points="18 4 15 9.5 12 21" />
                  <polyline points="9 9.5 12 4 15 9.5" />
                </svg>
              </div>
              <h2 className="mt-3 text-xl font-bold tracking-tight text-[#43060b] sm:text-2xl">
                Items
              </h2>
              <p className="mt-1 text-sm text-[#6d4540]">Manage items</p>
            </Link>
          </section>
        </div>
      )}
    </OwnerShell>
  );
}
