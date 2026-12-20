"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { getTodayRates, type TodayRatesResponse } from "@/lib/api";
import { getCachedPublicData } from "@/lib/publicDataCache";
import { BullionIllustration } from "./BullionIllustration";

const DEFAULT_RATES: TodayRatesResponse = {
  gold24kPerGram: 7860,
  gold22kPerGram: 7205,
  silverPerGram: 98.5,
  currency: "INR",
  unit: "gm",
  source: "fallback",
  updatedAt: "",
};

const subscribeNoop = () => () => {};

const formatInr = (value: number, fractionDigits = 0): string =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);

const formatDisplayDate = (date: Date): string =>
  new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);

export function TodayRatesSection() {
  const formattedDate = useSyncExternalStore(
    subscribeNoop,
    () => formatDisplayDate(new Date()),
    () => ""
  );
  const [rates, setRates] = useState<TodayRatesResponse>(
    () => getCachedPublicData<TodayRatesResponse>("public:rates") ?? DEFAULT_RATES
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => getCachedPublicData<TodayRatesResponse>("public:rates") === null
  );

  useEffect(() => {
    let active = true;
    getTodayRates((fresh) => {
      if (active) setRates(fresh);
    })
      .then((data) => {
        if (active) {
          setRates(data);
        }
      })
      .catch(() => {
        // Keep fallback rates if backend is unreachable
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section aria-labelledby="todays-rates-heading" className="w-full">
      {/* Live Current Date */}
      <div className="mb-5 flex items-center justify-center gap-2 text-sm font-medium tracking-wide text-[#f9e1a0] sm:text-base">
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0 text-[#f1c453] sm:h-5 sm:w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="17" rx="3" />
          <path d="M8 2v4M16 2v4M3 9h18" />
          <circle cx="8.5" cy="13.5" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="12" cy="13.5" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="15.5" cy="13.5" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="8.5" cy="17" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none" />
        </svg>
        <span className="min-h-[1.25rem]">
          {formattedDate || "\u00A0"}
        </span>
      </div>

      {/* Section Pill Header */}
      <div className="mb-4 flex items-center justify-center gap-3">
        <span className="h-[1px] flex-1 max-w-16 bg-gradient-to-r from-transparent to-[#e0ac43]/80 sm:max-w-28" />
        <div className="inline-flex items-center gap-2 rounded-full border border-[#fff2b8]/85 bg-gradient-to-b from-[#fce69c] via-[#ebb744] to-[#c5871b] px-6 py-1.5 shadow-[0_0_16px_rgba(244,196,79,0.28),0_6px_16px_rgba(0,0,0,0.35)]">
          <h2
            id="todays-rates-heading"
            className="font-sans text-sm font-bold tracking-wide text-[#42060b] sm:text-base"
          >
            Today&apos;s Rates
          </h2>
          {(rates.source === "live" || rates.source === "admin") && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-[#42060b]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#42060b]"
              title={
                rates.source === "admin"
                  ? "Today's updated market rate"
                  : "Live international spot rate converted to INR"
              }
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-700" />
              Live
            </span>
          )}
        </div>
        <span className="h-[1px] flex-1 max-w-16 bg-gradient-to-l from-transparent to-[#e0ac43]/80 sm:max-w-28" />
      </div>

      {/* Gold & Silver Rate Cards with Shining Golden Borders */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        {/* Gold Rate Card */}
        <article className="rounded-2xl bg-[linear-gradient(125deg,#b67b16_0%,#fff8cc_24%,#f2be49_48%,#fffce2_68%,#c98c1f_85%,#ffe996_100%)] p-[2px] shadow-[0_0_20px_rgba(246,200,86,0.38),0_10px_26px_rgba(10,0,2,0.48)]">
          <div className="flex h-full flex-col items-center justify-center gap-2 rounded-[14px] bg-[linear-gradient(155deg,#fffcf2_0%,#fbefc9_58%,#f3dc9f_100%)] px-3 py-3.5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.92)] sm:flex-row sm:justify-start sm:gap-4 sm:px-6 sm:py-5 sm:text-left">
            <BullionIllustration metal="gold" />
            <div className="min-w-0">
              <div className="flex items-center justify-center gap-1.5 sm:justify-start">
                <p className="text-xs font-bold tracking-tight text-[#4c080e] sm:text-sm">
                  Gold Rate
                </p>
                <span className="rounded bg-[#6f1a12]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#6f1a12]">
                  24K
                </span>
              </div>
              <p className="mt-0.5 text-base font-extrabold tabular-nums tracking-tight text-[#2b0407] sm:text-2xl">
                {isLoading ? (
                  <span className="inline-block h-6 w-24 animate-pulse rounded bg-[#d4a13e]/30 align-middle" />
                ) : (
                  <>
                    &#8377; {formatInr(rates.gold24kPerGram)}{" "}
                    <span className="text-xs font-semibold text-[#6b2626] sm:text-sm">
                      /gm
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>
        </article>

        {/* Silver Rate Card */}
        <article className="rounded-2xl bg-[linear-gradient(125deg,#b67b16_0%,#fff8cc_24%,#f2be49_48%,#fffce2_68%,#c98c1f_85%,#ffe996_100%)] p-[2px] shadow-[0_0_20px_rgba(246,200,86,0.38),0_10px_26px_rgba(10,0,2,0.48)]">
          <div className="flex h-full flex-col items-center justify-center gap-2 rounded-[14px] bg-[linear-gradient(155deg,#fffcf2_0%,#fbefc9_58%,#f3dc9f_100%)] px-3 py-3.5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.92)] sm:flex-row sm:justify-start sm:gap-4 sm:px-6 sm:py-5 sm:text-left">
            <BullionIllustration metal="silver" />
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-tight text-[#4c080e] sm:text-sm">
                Silver Rate
              </p>
              <p className="mt-0.5 text-base font-extrabold tabular-nums tracking-tight text-[#2b0407] sm:text-2xl">
                {isLoading ? (
                  <span className="inline-block h-6 w-24 animate-pulse rounded bg-[#d4a13e]/30 align-middle" />
                ) : (
                  <>
                    &#8377; {formatInr(rates.silverPerGram, 2)}{" "}
                    <span className="text-xs font-semibold text-[#6b2626] sm:text-sm">
                      /gm
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
