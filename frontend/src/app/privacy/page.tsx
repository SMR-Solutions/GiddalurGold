import type { Metadata } from "next";
import Link from "next/link";
import { InfoPageShell } from "@/components/InfoPageShell";

export const metadata: Metadata = {
  title: "Privacy Policy — Giddalur Gold",
  description: "How Giddalur Gold handles customer and shop owner information.",
};

const PRIVACY_ITEMS = [
  "Customers can explore jewellery collections without creating an account.",
  "Shop owners sign in securely using their Google account.",
  "We use account information, such as the owner's name and email address, to manage their account.",
  "Shop details, including the shop name, address, business contact number and uploaded jewellery images, may be visible to everyone.",
  "Your saved jewellery designs are stored locally on your device.",
  "We may collect basic usage information to improve the application and provide shop owners with insights.",
  "We do not sell your personal information.",
  "We use trusted third-party services to support authentication, data storage, image hosting and application hosting.",
  "WhatsApp enquiries take you to WhatsApp and are handled according to its own privacy policy.",
  "We take reasonable measures to protect your information.",
  "Shop owners can contact us to request correction or deletion of their account and personal information.",
] as const;

export default function PrivacyPage() {
  return (
    <InfoPageShell
      title="Privacy Policy"
      subtitle="Your privacy matters to us."
    >
      <ul className="space-y-3 text-sm leading-relaxed text-[#430a0f] sm:text-base">
        {PRIVACY_ITEMS.map((item) => (
          <li key={item} className="flex items-start gap-2.5">
            <span
              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#b67b16]"
              aria-hidden="true"
            />
            <span>{item}</span>
          </li>
        ))}
        <li className="flex items-start gap-2.5">
          <span
            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#b67b16]"
            aria-hidden="true"
          />
          <span>
            For privacy-related questions or concerns, please reach us through
            the{" "}
            <Link
              href="/contact"
              className="font-semibold text-[#7a1118] underline decoration-[#b67b16] underline-offset-2 hover:text-[#4c080e]"
            >
              Contact Us
            </Link>{" "}
            page.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <span
            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#b67b16]"
            aria-hidden="true"
          />
          <span>This policy may be updated as our application evolves.</span>
        </li>
      </ul>
    </InfoPageShell>
  );
}
