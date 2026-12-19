"use client";

import Link from "next/link";
import { useSavedItems } from "@/lib/savedItems";

export function SavedItemsButton() {
  const savedItems = useSavedItems();

  if (savedItems.length === 0) {
    return null;
  }

  return (
    <Link
      href="/saved"
      aria-label={`View ${savedItems.length} saved jewellery items`}
      className="inline-flex items-center gap-1.5 rounded-full border border-[#e0ac43]/55 bg-[#320408]/90 px-3 py-1.5 text-xs font-bold text-[#f9e1a0] shadow-[0_4px_12px_rgba(0,0,0,0.3)] transition hover:border-[#f4cd71] hover:text-white"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4 shrink-0 fill-[#f43f5e] text-[#f43f5e]"
        aria-hidden="true"
      >
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      </svg>
      <span className="tabular-nums">{savedItems.length}</span>
    </Link>
  );
}
