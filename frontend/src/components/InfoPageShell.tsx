import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Footer } from "./Footer";
import { SavedItemsButton } from "./SavedItemsButton";

interface InfoPageShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function InfoPageShell({
  title,
  subtitle,
  children,
}: InfoPageShellProps) {
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <header className="relative z-10 border-b border-[#e0ac43]/25 bg-[#1b0104]/70 backdrop-blur-sm">
        <div className="mx-auto grid w-full max-w-4xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-3.5 sm:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 justify-self-start transition-opacity hover:opacity-90"
          >
            <Image
              src="/icons/brand-logo.png"
              alt="Gold Showroom"
              width={36}
              height={36}
              unoptimized
              className="h-8 w-8 shrink-0 object-contain sm:h-9 sm:w-9"
            />
            <span className="font-display text-sm font-bold tracking-wide sm:text-xl gold-gradient-text">
              Gold Showroom
            </span>
          </Link>

          <div className="justify-self-center">
            <SavedItemsButton />
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 justify-self-end rounded-full border border-[#e0ac43]/50 bg-[#3a0409]/80 px-3.5 py-1.5 text-xs font-semibold text-[#f9e1a0] transition hover:border-[#f2c864] hover:text-white sm:text-sm"
          >
            <span aria-hidden="true">&larr;</span>
            <span>Home</span>
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-8 sm:py-12">
        <div className="mb-6 text-center sm:mb-8">
          <h1 className="font-display text-3xl font-bold tracking-wide sm:text-4xl gold-gradient-text">
            {title}
          </h1>
          {subtitle && (
            <p className="mx-auto mt-2.5 max-w-2xl text-sm font-medium text-[#f6dd9c] sm:text-base">
              {subtitle}
            </p>
          )}
        </div>

        <div className="rounded-2xl bg-[linear-gradient(125deg,#b67b16_0%,#fff8cc_24%,#f2be49_48%,#fffce2_68%,#c98c1f_85%,#ffe996_100%)] p-[1.5px] shadow-[0_14px_34px_rgba(10,0,2,0.5)]">
          <div className="rounded-[15px] bg-[linear-gradient(160deg,#fffdf6_0%,#fbf0cf_60%,#f5e1a8_100%)] px-5 py-6 text-[#34070b] sm:px-8 sm:py-8">
            {children}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
