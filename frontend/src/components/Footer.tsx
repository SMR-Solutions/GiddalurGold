import Link from "next/link";

const FOOTER_LINKS = [
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/contact" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
] as const;

export function Footer() {
  return (
    <footer className="relative z-10 mt-10 w-full border-t border-[#e0ac43]/25 bg-[#1b0104]/75">
      <div className="mx-auto max-w-4xl px-4 py-9 text-center sm:px-8 sm:py-11">
        <h2 className="font-display text-xl font-bold tracking-wide text-[#eab949] sm:text-2xl">
          Giddalur GOLD
        </h2>

        <p className="mt-3 text-sm font-bold text-[#fff3d1] sm:text-base">
          Explore Online. Choose Your Favourite. Shop Offline.
        </p>

        <p className="mx-auto mt-2.5 max-w-2xl text-xs leading-relaxed text-[#f2dfb0]/85 sm:text-sm">
          Discover jewellery designs from local gold shops, compare collections,
          save your favourites and enquire directly from the comfort of your
          home &mdash; before visiting the shop.
        </p>

        <div
          className="my-6 h-[1px] w-full bg-gradient-to-r from-transparent via-[#e0ac43]/55 to-transparent"
          aria-hidden="true"
        />

        <p className="text-xs text-[#f2dfb0]/85 sm:text-sm">
          Empowering local jewellers to showcase their collections online and
          reach more customers.
        </p>

        <nav
          aria-label="Footer links"
          className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-[#fff3d1] sm:text-sm"
        >
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="transition-colors hover:text-[#f2c864]"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <p className="mt-4 text-xs text-[#e8d2a0]/75">
          &copy; 2026 Giddalur Gold. All rights reserved.
        </p>

        <div className="mt-6 flex flex-col items-center">
          <p className="text-xs text-[#f2dfb0]/90 sm:text-sm">
            Own a jewellery shop?
          </p>
          <Link
            href="/join"
            className="mt-2.5 inline-flex items-center gap-2 rounded-xl bg-[linear-gradient(180deg,#f6cf67_0%,#d8a431_100%)] px-6 py-2.5 text-sm font-bold tracking-wider text-[#2b0407] shadow-[0_6px_18px_rgba(0,0,0,0.4)] transition hover:brightness-105 active:scale-[0.98]"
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
              <path d="M3 9l1.5-5h15L21 9" />
              <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
              <path d="M5 11v9h14v-9" />
              <path d="M9 20v-5h6v5" />
            </svg>
            <span>JOIN</span>
          </Link>
        </div>
      </div>
    </footer>
  );
}
