"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ApiError,
  getAdminOverview,
  updateAdminRates,
  updateAdminShopStatus,
  type AdminShopSummary,
  type TodayRatesResponse,
} from "@/lib/api";
import { publicEnv } from "@/lib/env";
import {
  getFirebaseAuth,
  markOwnerSessionActive,
  signOutOwner,
  subscribeOwnerAuth,
} from "@/lib/firebase";
import { OptimizedImage } from "./OptimizedImage";

function formatWhatsappDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+91 ${digits.slice(2)}`;
  }
  return raw;
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function AdminPanelClient() {
  const router = useRouter();
  const isSigningOutRef = useRef(false);

  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [rates, setRates] = useState<TodayRatesResponse | null>(null);
  const [goldInput, setGoldInput] = useState("");
  const [silverInput, setSilverInput] = useState("");
  const [savingRates, setSavingRates] = useState(false);
  const [rateFeedback, setRateFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [shops, setShops] = useState<AdminShopSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [togglingShopId, setTogglingShopId] = useState<string | null>(null);
  const [shopFeedback, setShopFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const getAdminToken = useCallback(async (): Promise<string> => {
    const current = getFirebaseAuth().currentUser;
    if (
      !current ||
      current.email?.trim().toLowerCase() !== publicEnv.adminEmail
    ) {
      throw new Error("Admin session expired.");
    }
    return current.getIdToken();
  }, []);

  useEffect(() => {
    let active = true;

    const unsubscribe = subscribeOwnerAuth(async (firebaseUser) => {
      if (!active) return;

      if (!firebaseUser) {
        if (!isSigningOutRef.current) {
          router.replace("/");
        }
        return;
      }

      const email = firebaseUser.email?.trim().toLowerCase();
      if (email !== publicEnv.adminEmail) {
        router.replace("/");
        return;
      }

      try {
        const token = await firebaseUser.getIdToken();
        let overview;
        try {
          overview = await getAdminOverview(token);
        } catch (firstErr) {
          if (firstErr instanceof ApiError && firstErr.status === 401) {
            const freshToken = await firebaseUser.getIdToken(true);
            overview = await getAdminOverview(freshToken);
          } else {
            throw firstErr;
          }
        }

        if (!active) return;
        markOwnerSessionActive(true);
        setAuthorized(true);
        setRates(overview.rates);
        setGoldInput(String(overview.rates.gold24kPerGram));
        setSilverInput(String(overview.rates.silverPerGram));
        setShops(overview.shops);
        setLoadError(null);
      } catch (err) {
        if (!active) return;
        if (
          err instanceof ApiError &&
          (err.status === 401 || err.status === 403)
        ) {
          await signOutOwner().catch(() => undefined);
          router.replace("/");
          return;
        }
        setAuthorized(true);
        setLoadError(
          err instanceof Error
            ? err.message
            : "Could not load Admin Panel data."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [router]);

  const handleSignOut = async () => {
    isSigningOutRef.current = true;
    setSigningOut(true);
    try {
      await signOutOwner();
    } finally {
      router.replace("/");
    }
  };

  const handleSaveRates = async (e: React.FormEvent) => {
    e.preventDefault();
    setRateFeedback(null);

    const parsedGold = Number(goldInput);
    const parsedSilver = Number(silverInput);

    if (!Number.isFinite(parsedGold) || parsedGold <= 0) {
      setRateFeedback({
        type: "error",
        message: "Please enter a valid positive Gold Rate (24K /gm).",
      });
      return;
    }

    if (!Number.isFinite(parsedSilver) || parsedSilver <= 0) {
      setRateFeedback({
        type: "error",
        message: "Please enter a valid positive Silver Rate (/gm).",
      });
      return;
    }

    setSavingRates(true);
    try {
      const token = await getAdminToken();
      const updated = await updateAdminRates(token, {
        gold24kPerGram: parsedGold,
        silverPerGram: parsedSilver,
      });
      setRates(updated);
      setGoldInput(String(updated.gold24kPerGram));
      setSilverInput(String(updated.silverPerGram));
      setRateFeedback({
        type: "success",
        message: "Rates saved and published live on the Home page!",
      });
      window.setTimeout(() => setRateFeedback(null), 4000);
    } catch (err) {
      setRateFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Could not update rates.",
      });
    } finally {
      setSavingRates(false);
    }
  };

  const handleToggleShop = async (shop: AdminShopSummary) => {
    if (togglingShopId) return;
    setShopFeedback(null);
    setTogglingShopId(shop.id);

    const nextActive = !shop.is_active;
    try {
      const token = await getAdminToken();
      const updatedShop = await updateAdminShopStatus(
        token,
        shop.id,
        nextActive
      );
      setShops((prev) =>
        prev.map((entry) => (entry.id === shop.id ? updatedShop : entry))
      );
      setShopFeedback({
        type: "success",
        message: `${updatedShop.shop_name} is now ${
          updatedShop.is_active
            ? "ACTIVE (visible on Home)"
            : "OFF (hidden from Home)"
        }.`,
      });
      window.setTimeout(() => setShopFeedback(null), 3500);
    } catch (err) {
      setShopFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not update shop visibility.",
      });
    } finally {
      setTogglingShopId(null);
    }
  };

  const filteredShops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return shops;
    return shops.filter(
      (s) =>
        s.shop_name.toLowerCase().includes(q) ||
        s.owner_name.toLowerCase().includes(q) ||
        s.owner_email.toLowerCase().includes(q) ||
        s.whatsapp_number.includes(q)
    );
  }, [shops, searchQuery]);

  const activeCount = useMemo(
    () => shops.filter((s) => s.is_active).length,
    [shops]
  );

  // Never render admin UI until client check confirms authorized admin identity
  if (loading || !authorized) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-sm text-[#f6dd9c]">
        Verifying access...
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 flex-col">
      {/* Admin Header */}
      <header className="sticky top-0 z-30 border-b border-[#e0ac43]/25 bg-[#1b0104]/85 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex cursor-pointer items-center gap-2.5 text-left transition-opacity hover:opacity-90"
          >
            <Image
              src="/icons/brand-logo.png"
              alt="Gold Showroom"
              width={34}
              height={34}
              unoptimized
              className="h-8 w-8 shrink-0 object-contain"
            />
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-bold tracking-wide sm:text-xl gold-gradient-text">
                Gold Showroom
              </span>
              <span className="rounded-full border border-[#e0ac43]/50 bg-[#eab949]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#f6cf6e]">
                Admin
              </span>
            </div>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="rounded-full border border-[#e0ac43]/45 bg-[#320408] px-3 py-1.5 text-xs font-semibold text-[#f9e1a0] transition hover:border-[#f4cd71] hover:text-white"
            >
              Home
            </Link>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className="cursor-pointer rounded-full border border-red-400/45 bg-red-950/60 px-3 py-1.5 text-xs font-semibold text-red-100 transition hover:bg-red-900/75 disabled:opacity-60"
            >
              {signingOut ? "Signing out..." : "Sign Out"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-4 py-7 sm:px-8 sm:py-10">
        {loadError && (
          <div className="rounded-2xl border border-red-400/40 bg-red-950/60 p-5 text-sm text-red-100">
            {loadError}
          </div>
        )}

        {/* Section 1: Daily Gold & Silver Rates */}
        <section className="ivory-card rounded-2xl p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d4a13e]/35 pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8a5810]">
                Daily Market Rates
              </p>
              <h1 className="mt-0.5 font-display text-2xl font-bold text-[#43060b]">
                Update Gold &amp; Silver Rates
              </h1>
            </div>
            {rates && (
              <div className="text-right text-xs text-[#6d4540]">
                <span className="inline-block rounded-full bg-[#5a1414]/10 px-2.5 py-0.5 font-bold uppercase text-[#5a1414]">
                  {rates.source === "admin"
                    ? "Admin Saved"
                    : rates.source === "live"
                      ? "Live Spot"
                      : "Default"}
                </span>
                {rates.updatedAt && (
                  <p className="mt-1 text-[11px]">
                    Updated: {formatDateTime(rates.updatedAt)}
                  </p>
                )}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => void handleSaveRates(e)}
            className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end"
          >
            <div>
              <label
                htmlFor="admin-gold-rate"
                className="block text-xs font-bold uppercase tracking-wider text-[#5a1414]"
              >
                Gold Rate (24K /gm in &#8377;)
              </label>
              <input
                id="admin-gold-rate"
                type="number"
                step="0.01"
                min="1"
                required
                value={goldInput}
                onChange={(e) => setGoldInput(e.target.value)}
                disabled={savingRates}
                placeholder="e.g. 10874"
                className="mt-1.5 w-full rounded-xl border border-[#c78f28]/60 bg-white px-4 py-2.5 text-base font-bold text-[#2b0407] outline-none transition focus:border-[#8a5810] focus:ring-2 focus:ring-[#eab949]/40 disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="admin-silver-rate"
                className="block text-xs font-bold uppercase tracking-wider text-[#5a1414]"
              >
                Silver Rate (/gm in &#8377;)
              </label>
              <input
                id="admin-silver-rate"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={silverInput}
                onChange={(e) => setSilverInput(e.target.value)}
                disabled={savingRates}
                placeholder="e.g. 127.56"
                className="mt-1.5 w-full rounded-xl border border-[#c78f28]/60 bg-white px-4 py-2.5 text-base font-bold text-[#2b0407] outline-none transition focus:border-[#8a5810] focus:ring-2 focus:ring-[#eab949]/40 disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={savingRates}
              className="w-full cursor-pointer rounded-xl bg-[linear-gradient(180deg,#f6cf67_0%,#d8a431_100%)] px-6 py-3 text-sm font-bold text-[#2b0407] shadow-[0_6px_16px_rgba(0,0,0,0.2)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60 lg:w-auto"
            >
              {savingRates ? "Saving..." : "Save Rates"}
            </button>
          </form>

          {rateFeedback && (
            <p
              role={rateFeedback.type === "error" ? "alert" : "status"}
              className={`mt-4 rounded-xl px-4 py-2.5 text-xs font-semibold sm:text-sm ${
                rateFeedback.type === "success"
                  ? "border border-emerald-600/35 bg-emerald-50 text-emerald-900"
                  : "border border-red-600/35 bg-red-50 text-red-900"
              }`}
            >
              {rateFeedback.message}
            </p>
          )}
        </section>

        {/* Section 2: All Joined Shop Owners */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold sm:text-2xl gold-gradient-text">
                Joined Shop Owners ({shops.length})
              </h2>
              <p className="mt-0.5 text-xs text-[#f2dfb0]/80">
                Active: {activeCount} &middot; Off: {shops.length - activeCount}
              </p>
            </div>

            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search shop, owner or email..."
              className="w-full rounded-xl border border-[#e0ac43]/40 bg-[#1b0104]/85 px-4 py-2 text-sm text-white placeholder-stone-400 outline-none focus:border-[#f4cd71] sm:w-72"
            />
          </div>

          {shopFeedback && (
            <div
              role={shopFeedback.type === "error" ? "alert" : "status"}
              className={`rounded-xl px-4 py-2.5 text-xs font-medium sm:text-sm ${
                shopFeedback.type === "success"
                  ? "border border-emerald-400/40 bg-emerald-950/60 text-emerald-100"
                  : "border border-red-400/40 bg-red-950/60 text-red-100"
              }`}
            >
              {shopFeedback.message}
            </div>
          )}

          {filteredShops.length === 0 ? (
            <div className="ivory-card rounded-2xl p-8 text-center text-sm font-semibold text-[#5a1414]">
              {shops.length === 0
                ? "No shop owners have joined yet."
                : "No shops match your search."}
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredShops.map((shop) => {
                const isBusy = togglingShopId === shop.id;
                return (
                  <article
                    key={shop.id}
                    className={`ivory-card rounded-2xl p-4 sm:p-5 ${
                      shop.is_active ? "" : "opacity-90"
                    }`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      {/* Shop Photo + Details */}
                      <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
                        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#d4a13e] bg-[#2a0408] sm:h-20 sm:w-20">
                          {shop.photo_url ? (
                            <OptimizedImage
                              src={shop.photo_url}
                              alt={shop.shop_name}
                              preset="shop"
                              version={shop.updated_at}
                              fill
                              sizes="80px"
                              className="object-cover"
                            />
                          ) : (
                            <span className="font-display text-lg font-bold gold-gradient-text">
                              {shop.shop_name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-[#43060b] sm:text-lg">
                              {shop.shop_name}
                            </h3>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                shop.is_active
                                  ? "bg-emerald-700/15 text-emerald-900"
                                  : "bg-red-700/15 text-red-900"
                              }`}
                            >
                              {shop.is_active ? "Active" : "OFF"}
                            </span>
                          </div>

                          <p className="text-xs font-semibold text-[#5a1414]">
                            Owner: {shop.owner_name} &middot;{" "}
                            <span className="font-normal text-[#6d4540]">
                              {shop.owner_email}
                            </span>
                          </p>

                          <p className="text-xs text-[#6d4540]">
                            WhatsApp:{" "}
                            <a
                              href={`https://wa.me/${shop.whatsapp_number}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-[#127338] hover:underline"
                            >
                              {formatWhatsappDisplay(shop.whatsapp_number)}
                            </a>
                          </p>

                          <p className="text-xs text-[#6d4540]">
                            Address: {shop.address}
                          </p>

                          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-semibold text-[#754d46]">
                            <span>Categories: {shop.category_count}</span>
                            <span>Items: {shop.item_count}</span>
                            {shop.is_active && (
                              <Link
                                href={`/shop/${shop.slug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#8a5810] underline hover:text-[#43060b]"
                              >
                                /shop/{shop.slug}
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Active / Inactive Toggle */}
                      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#d4a13e]/35 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                        <span className="text-xs font-bold text-[#5a1414]">
                          {shop.is_active
                            ? "Showroom ON"
                            : "Showroom OFF"}
                        </span>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={shop.is_active}
                          aria-label={`Toggle ${shop.shop_name} active status`}
                          disabled={isBusy}
                          onClick={() => void handleToggleShop(shop)}
                          className={`relative inline-flex h-8 w-16 shrink-0 cursor-pointer items-center rounded-full border p-1 transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                            shop.is_active
                              ? "border-emerald-700 bg-emerald-600"
                              : "border-stone-400 bg-stone-300"
                          }`}
                        >
                          <span
                            className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                              shop.is_active ? "translate-x-8" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
