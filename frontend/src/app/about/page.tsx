import type { Metadata } from "next";
import { InfoPageShell } from "@/components/InfoPageShell";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "About Gold Showroom — Connecting local jewellers with customers through technology.",
};

export default function AboutPage() {
  return (
    <InfoPageShell
      title="About Us"
      subtitle="Connecting local jewellers with customers through technology."
    >
      <div className="space-y-5 text-sm leading-relaxed text-[#430a0f] sm:text-base">
        <p>
          Gold Showroom was built by a software engineer with a passion for
          solving real-world problems and helping local businesses grow through
          technology.
        </p>

        <p>
          Our goal is to bring local jewellery shops online and make jewellery
          shopping more convenient for everyone.
        </p>

        <div className="grid gap-4 pt-2 sm:grid-cols-2">
          <section className="rounded-xl border border-[#d4a13e]/70 bg-[#fffdf7]/80 p-4 sm:p-5">
            <h2 className="font-display text-lg font-bold text-[#5a0b12]">
              For customers
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#430a0f]">
              Explore jewellery designs from local shops, compare collections,
              save your favourites and enquire from home before visiting a shop.
            </p>
          </section>

          <section className="rounded-xl border border-[#d4a13e]/70 bg-[#fffdf7]/80 p-4 sm:p-5">
            <h2 className="font-display text-lg font-bold text-[#5a0b12]">
              For shop owners
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#430a0f]">
              Create your own digital showroom, showcase your latest jewellery
              designs and reach more customers online.
            </p>
          </section>
        </div>

        <p className="pt-2 font-semibold text-[#5a0b12]">
          Together, let&apos;s make local jewellery shopping easier, smarter and
          more connected.
        </p>
      </div>
    </InfoPageShell>
  );
}
