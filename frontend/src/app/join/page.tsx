import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { JoinShopForm } from "@/components/JoinShopForm";

export const metadata: Metadata = {
  title: "Join Giddalur Gold — Register Your Jewellery Shop",
  description:
    "Create your jewellery shop digital showroom on Giddalur Gold using Google Sign-In.",
};

export default function JoinPage() {
  return (
    <div className="relative flex flex-1 flex-col">
      <header className="border-b border-[#e0ac43]/20 bg-[#1b0104]/75 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between px-4 py-3.5 sm:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 transition-opacity hover:opacity-90"
          >
            <Image
              src="/icons/brand-logo.png"
              alt="Giddalur Gold"
              width={34}
              height={34}
              unoptimized
              className="h-8 w-8 object-contain"
            />
            <span className="font-display text-lg font-bold tracking-wide gold-gradient-text">
              Giddalur Gold
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#e0ac43]/50 bg-[#3a0409]/80 px-3.5 py-1.5 text-xs font-semibold text-[#f9e1a0] transition hover:border-[#f2c864] hover:text-white sm:text-sm"
          >
            <span aria-hidden="true">&larr;</span>
            <span>Home</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-4 py-8 sm:px-8 sm:py-12">
        <JoinShopForm />
      </main>
    </div>
  );
}
