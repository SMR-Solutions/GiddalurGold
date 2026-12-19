import type { Metadata } from "next";
import { InfoPageShell } from "@/components/InfoPageShell";
import { publicEnv } from "@/lib/env";

export const metadata: Metadata = {
  title: "Contact Us — Giddalur Gold",
  description:
    "Questions, account setup, feedback and support for Giddalur Gold.",
};

const PREFILLED_WHATSAPP_MESSAGE =
  "Hi! I would like to know more about Giddalur Gold or need help setting up my shop account.";

export default function ContactPage() {
  const encodedMessage = encodeURIComponent(PREFILLED_WHATSAPP_MESSAGE);
  const whatsappUrl = publicEnv.supportWhatsapp
    ? `https://wa.me/${publicEnv.supportWhatsapp}?text=${encodedMessage}`
    : `https://wa.me/?text=${encodedMessage}`;

  return (
    <InfoPageShell
      title="Contact Us"
      subtitle="Have a question about Giddalur Gold?"
    >
      <div className="space-y-6 text-sm leading-relaxed text-[#430a0f] sm:text-base">
        <p>
          Whether you are a customer, a jewellery shop owner or someone who
          needs help setting up a digital showroom, we&apos;re here to help.
        </p>

        <section className="rounded-xl border border-[#d4a13e]/80 bg-[#fffdf7]/85 p-5 sm:p-6">
          <h2 className="font-display text-xl font-bold text-[#5a0b12]">
            Contact us on WhatsApp
          </h2>
          <p className="mt-1.5 text-sm text-[#571a1f]">
            Questions, account setup, feedback and support.
          </p>

          <div className="mt-5">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 rounded-xl bg-[#168a44] px-5 py-3 text-sm font-bold text-white shadow-[0_6px_16px_rgba(22,138,68,0.28)] transition hover:bg-[#127338] active:scale-[0.98]"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5 shrink-0 fill-current"
                aria-hidden="true"
              >
                <path d="M12.04 2a9.9 9.9 0 0 0-8.48 15.02L2.5 22l5.12-1.34A9.9 9.9 0 1 0 12.04 2Zm0 18.06a8.12 8.12 0 0 1-4.14-1.13l-.3-.18-3.04.8.81-2.96-.2-.31a8.13 8.13 0 1 1 6.87 3.78Zm4.46-6.08c-.24-.12-1.45-.72-1.67-.8-.22-.08-.39-.12-.55.12-.16.25-.63.8-.78.96-.14.16-.29.18-.53.06a6.66 6.66 0 0 1-1.96-1.21 7.3 7.3 0 0 1-1.36-1.69c-.14-.24-.02-.38.1-.5.11-.11.25-.29.37-.43.12-.14.16-.24.25-.41.08-.16.04-.31-.02-.43-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47c-.16 0-.43.06-.66.31-.22.25-.86.84-.86 2.04 0 1.21.88 2.37 1 2.54.12.16 1.73 2.64 4.18 3.7.58.25 1.04.4 1.39.51.59.19 1.12.16 1.54.1.47-.07 1.45-.59 1.65-1.16.21-.57.21-1.06.15-1.16-.06-.1-.23-.16-.47-.29Z" />
              </svg>
              <span>Chat with us</span>
            </a>
          </div>
        </section>
      </div>
    </InfoPageShell>
  );
}
