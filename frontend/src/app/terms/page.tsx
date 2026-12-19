import type { Metadata } from "next";
import { InfoPageShell } from "@/components/InfoPageShell";

export const metadata: Metadata = {
  title: "Terms & Conditions — Giddalur Gold",
  description:
    "Terms and conditions for customers and shop owners using Giddalur Gold.",
};

const CUSTOMER_TERMS = [
  "Giddalur Gold is a platform for exploring jewellery designs and contacting local jewellery shops.",
  "We do not directly sell jewellery or accept payments for jewellery purchases.",
  "Product availability, weight, purity, prices and other details must be confirmed with the respective shop owner.",
  "All purchases and payments are handled directly between the customer and the jewellery shop.",
  "Please verify jewellery details before making a purchase.",
  "Children should seek help from a parent or guardian before making purchases.",
] as const;

const OWNER_TERMS = [
  "Provide genuine and accurate shop information.",
  "Only upload jewellery images and content that you own or have permission to use.",
  "Do not post misleading information, fake products or inappropriate content.",
  "Keep your jewellery collections updated.",
  "You are responsible for your products, customer enquiries and sales.",
  "Keep your account secure.",
] as const;

const GENERAL_TERMS = [
  "Do not misuse the application or interfere with other users.",
  "Accounts and content that violate these terms may be removed.",
  "Features and subscription charges may change over time, with appropriate notice.",
  "Nothing in these terms limits your rights under applicable law.",
] as const;

function TermsSection({
  heading,
  items,
}: {
  heading: string;
  items: readonly string[];
}) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-lg font-bold text-[#5a0b12] sm:text-xl">
        {heading}
      </h2>
      <ul className="space-y-2.5 text-sm leading-relaxed text-[#430a0f] sm:text-base">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2.5">
            <span
              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#b67b16]"
              aria-hidden="true"
            />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function TermsPage() {
  return (
    <InfoPageShell
      title="Terms & Conditions"
      subtitle="By using Giddalur Gold, you agree to the following:"
    >
      <div className="space-y-6">
        <TermsSection heading="For customers" items={CUSTOMER_TERMS} />
        <hr className="border-[#d4a13e]/40" />
        <TermsSection heading="For shop owners" items={OWNER_TERMS} />
        <hr className="border-[#d4a13e]/40" />
        <TermsSection heading="General" items={GENERAL_TERMS} />
      </div>
    </InfoPageShell>
  );
}
