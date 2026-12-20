"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ApiError,
  getAdminOverview,
  getMyShop,
  registerShop,
} from "@/lib/api";
import { publicEnv } from "@/lib/env";
import {
  markOwnerSessionActive,
  signInWithGoogle,
  signOutOwner,
  subscribeOwnerAuth,
} from "@/lib/firebase";

function getFriendlyAuthError(err: unknown): string {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = String((err as { code?: unknown }).code);
    if (code === "auth/popup-closed-by-user") {
      return "Google sign-in was cancelled. Please select a Google account to continue.";
    }
    if (code === "auth/popup-blocked") {
      return "Pop-up was blocked by your browser. Please allow pop-ups and try again.";
    }
  }
  return err instanceof Error ? err.message : "Something went wrong. Please try again.";
}

export function JoinShopForm() {
  const router = useRouter();
  const [ownerName, setOwnerName] = useState("");
  const [shopName, setShopName] = useState("");
  const [address, setAddress] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already signed in as admin or owner, redirect to their panel
  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeOwnerAuth(async (firebaseUser) => {
      if (!firebaseUser || !active) return;

      const userEmail = firebaseUser.email?.trim().toLowerCase();
      try {
        const token = await firebaseUser.getIdToken();

        if (userEmail === publicEnv.adminEmail) {
          try {
            await getAdminOverview(token);
          } catch (firstErr) {
            if (firstErr instanceof ApiError && firstErr.status === 401) {
              const freshToken = await firebaseUser.getIdToken(true);
              await getAdminOverview(freshToken);
            } else {
              throw firstErr;
            }
          }
          if (active) {
            markOwnerSessionActive(true);
            router.replace("/admin");
          }
          return;
        }

        try {
          await getMyShop(token);
        } catch (firstErr) {
          if (firstErr instanceof ApiError && firstErr.status === 401) {
            const freshToken = await firebaseUser.getIdToken(true);
            await getMyShop(freshToken);
          } else {
            throw firstErr;
          }
        }
        if (active) {
          markOwnerSessionActive(true);
          router.replace("/owner");
        }
      } catch {
        // Stay on /join if shop isn't registered yet
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [router]);

  const validateForm = (): string | null => {
    if (ownerName.trim().length < 2) {
      return "Please enter the owner's full name.";
    }
    if (shopName.trim().length < 2) {
      return "Please enter your jewellery shop name.";
    }
    if (address.trim().length < 5) {
      return "Please enter your complete shop address.";
    }
    const digits = whatsappNumber.replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return "Please enter a valid 10-digit WhatsApp mobile number.";
    }
    return null;
  };

  const handleContinueWithGoogle = async () => {
    setError(null);
    setIsSubmitting(true);

    try {
      const { idToken, user } = await signInWithGoogle();

      if (user.email?.trim().toLowerCase() === publicEnv.adminEmail) {
        await getAdminOverview(idToken);
        markOwnerSessionActive(true);
        router.replace("/admin");
        return;
      }

      try {
        await getMyShop(idToken);
        markOwnerSessionActive(true);
        router.replace("/owner");
        return;
      } catch (lookupErr) {
        if (!(lookupErr instanceof ApiError) || lookupErr.status !== 404) {
          await signOutOwner().catch(() => undefined);
          throw lookupErr;
        }
      }

      const validationError = validateForm();
      if (validationError) {
        await signOutOwner().catch(() => undefined);
        setError(
          `${user.email ? `No shop account found for ${user.email}. ` : ""}${validationError} Fill in the shop details above and click Continue with Google.`
        );
        return;
      }

      await registerShop(idToken, {
        ownerName: ownerName.trim(),
        shopName: shopName.trim(),
        address: address.trim(),
        whatsappNumber: whatsappNumber.replace(/\D/g, ""),
      });

      markOwnerSessionActive(true);
      router.replace("/owner");
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-lg rounded-2xl border border-[#e0ac43]/35 bg-[#161312]/95 p-6 shadow-[0_20px_50px_rgba(0,0,0,0.65)] sm:p-8">
      {/* Header */}
      <div className="flex flex-col items-center text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f2c864]/10 text-[#eab949]">
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 9l1.5-5h15L21 9" />
            <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
            <path d="M5 11v9h14v-9" />
            <path d="M9 20v-5h6v5" />
          </svg>
        </div>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-white">
          Join Gold Showroom
        </h1>
        <p className="mt-1 text-sm text-stone-400">
          Bring your jewellery shop online.
        </p>
      </div>

      <div className="my-5 h-[1px] w-full bg-white/10" aria-hidden="true" />

      {/* Form Fields */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleContinueWithGoogle();
        }}
        className="space-y-4"
        noValidate
      >
        <div>
          <label
            htmlFor="owner-name"
            className="block text-sm font-semibold text-stone-200"
          >
            Owner Name <span className="text-[#f2c864]">*</span>
          </label>
          <input
            id="owner-name"
            type="text"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            placeholder="Enter your full name"
            disabled={isSubmitting}
            className="mt-2 w-full rounded-full border border-white/15 bg-white/[0.03] px-4 py-2.5 text-sm text-white placeholder-stone-500 outline-none transition focus:border-[#eab949] focus:ring-1 focus:ring-[#eab949]/60 disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="shop-name"
            className="block text-sm font-semibold text-stone-200"
          >
            Shop Name <span className="text-[#f2c864]">*</span>
          </label>
          <input
            id="shop-name"
            type="text"
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder="Enter your jewellery shop name"
            disabled={isSubmitting}
            className="mt-2 w-full rounded-full border border-white/15 bg-white/[0.03] px-4 py-2.5 text-sm text-white placeholder-stone-500 outline-none transition focus:border-[#eab949] focus:ring-1 focus:ring-[#eab949]/60 disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="shop-address"
            className="block text-sm font-semibold text-stone-200"
          >
            Shop Address <span className="text-[#f2c864]">*</span>
          </label>
          <textarea
            id="shop-address"
            rows={3}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Enter your complete shop address"
            disabled={isSubmitting}
            className="mt-2 w-full resize-none rounded-2xl border border-white/15 bg-white/[0.03] px-4 py-2.5 text-sm text-white placeholder-stone-500 outline-none transition focus:border-[#eab949] focus:ring-1 focus:ring-[#eab949]/60 disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="whatsapp-number"
            className="block text-sm font-semibold text-stone-200"
          >
            WhatsApp Number <span className="text-[#f2c864]">*</span>
          </label>
          <div className="mt-2 flex items-center gap-2.5">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-sm font-semibold text-stone-200">
              <span className="text-xs font-bold text-stone-400">IN</span>
              <span>+91</span>
            </span>
            <input
              id="whatsapp-number"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={whatsappNumber}
              onChange={(e) =>
                setWhatsappNumber(e.target.value.replace(/\D/g, "").slice(0, 10))
              }
              placeholder="Enter mobile number"
              disabled={isSubmitting}
              className="w-full rounded-full border border-white/15 bg-white/[0.03] px-4 py-2.5 text-sm text-white placeholder-stone-500 outline-none transition focus:border-[#eab949] focus:ring-1 focus:ring-[#eab949]/60 disabled:opacity-60"
            />
          </div>
          <p className="mt-2 text-xs text-stone-400">
            Customers will enquire about jewellery through this number.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-400/40 bg-red-950/60 px-4 py-2.5 text-xs font-medium text-red-200"
          >
            {error}
          </div>
        )}

        <div className="pt-2">
          <div className="mb-4 h-[1px] w-full bg-white/10" aria-hidden="true" />
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-3 rounded-full border border-white/20 bg-white/[0.05] px-5 py-3 text-sm font-semibold text-white transition hover:border-[#eab949]/70 hover:bg-white/[0.09] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12Z"
              />
              <path
                fill="#34A853"
                d="M3.3 7.5 6.5 9.9C7.4 7.7 9.5 6.1 12 6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2c-3.8 0-7.1 2.2-8.7 5.3Z"
              />
              <path
                fill="#FBBC05"
                d="M12 21.8c2.6 0 4.8-.9 6.4-2.3l-3-2.4c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.4c1.6 3.2 4.9 5.4 8.8 5.4Z"
              />
              <path
                fill="#4285F4"
                d="M21.4 12.2c0-.7-.1-1.3-.2-2H12v3.9h5.4c-.3 1.4-1.1 2.5-2 3.2l3 2.4c1.8-1.6 3-4.1 3-7.5Z"
              />
            </svg>
            <span>
              {isSubmitting ? "Signing in with Google..." : "Continue with Google"}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
