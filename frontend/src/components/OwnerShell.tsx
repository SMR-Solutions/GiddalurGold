"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import {
  ApiError,
  cleanupOwnerMedia,
  getMyShop,
  updateOwnerProfile,
  updateOwnerShopPhoto,
  type ShopAccountData,
} from "@/lib/api";
import { publicEnv } from "@/lib/env";
import {
  getFirebaseAuth,
  markOwnerSessionActive,
  signOutOwner,
  subscribeOwnerAuth,
} from "@/lib/firebase";
import {
  uploadFilesToImageKitWithProgress,
  validateImageFile,
} from "@/lib/imageUpload";
import { OptimizedImage } from "./OptimizedImage";

export interface OwnerShellContext {
  account: ShopAccountData;
  getIdToken: () => Promise<string>;
}

interface OwnerShellProps {
  children: (ctx: OwnerShellContext) => ReactNode;
}

type EditableFieldKey =
  | "ownerName"
  | "shopName"
  | "whatsappNumber"
  | "address";

function PencilIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
    </svg>
  );
}

interface ProfileFieldCardProps {
  fieldKey: EditableFieldKey;
  label: string;
  displayValue: string;
  isEditing: boolean;
  draftValue: string;
  saving: boolean;
  multiline?: boolean;
  isPhone?: boolean;
  onStartEdit: (fieldKey: EditableFieldKey) => void;
  onDraftChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

function ProfileFieldCard({
  fieldKey,
  label,
  displayValue,
  isEditing,
  draftValue,
  saving,
  multiline = false,
  isPhone = false,
  onStartEdit,
  onDraftChange,
  onSave,
  onCancel,
}: ProfileFieldCardProps) {
  return (
    <div className="rounded-xl border border-[#e0ac43]/25 bg-[#2a0408]/75 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#e3b54e]">
          {label}
        </p>
        {!isEditing && (
          <button
            type="button"
            onClick={() => onStartEdit(fieldKey)}
            aria-label={`Edit ${label}`}
            title={`Edit ${label}`}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#e0ac43]/30 bg-white/5 text-[#f4cd71] transition hover:border-[#f4cd71] hover:bg-white/10 hover:text-white"
          >
            <PencilIcon />
          </button>
        )}
      </div>

      {!isEditing ? (
        <p
          className={`mt-1 text-sm ${
            multiline
              ? "leading-relaxed text-stone-200"
              : "font-semibold text-white"
          }`}
        >
          {displayValue}
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave();
          }}
          className="mt-2.5 space-y-2.5"
        >
          {multiline ? (
            <textarea
              rows={3}
              value={draftValue}
              onChange={(e) => onDraftChange(e.target.value)}
              disabled={saving}
              autoFocus
              className="w-full resize-none rounded-lg border border-white/20 bg-[#1a0205] px-3 py-2 text-sm text-white outline-none focus:border-[#eab949]"
            />
          ) : isPhone ? (
            <div className="flex items-center gap-2">
              <span className="inline-flex shrink-0 items-center rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-semibold text-stone-300">
                IN +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={draftValue}
                onChange={(e) =>
                  onDraftChange(e.target.value.replace(/\D/g, "").slice(0, 10))
                }
                disabled={saving}
                autoFocus
                className="w-full rounded-lg border border-white/20 bg-[#1a0205] px-3 py-2 text-sm text-white outline-none focus:border-[#eab949]"
              />
            </div>
          ) : (
            <input
              type="text"
              value={draftValue}
              onChange={(e) => onDraftChange(e.target.value)}
              disabled={saving}
              autoFocus
              className="w-full rounded-lg border border-white/20 bg-[#1a0205] px-3 py-2 text-sm text-white outline-none focus:border-[#eab949]"
            />
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onCancel}
              className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-stone-300 hover:text-white disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-lg bg-[#eab949] px-3.5 py-1.5 text-xs font-bold text-[#2b0407] hover:brightness-105 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function OwnerShell({ children }: OwnerShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isSigningOutRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [account, setAccount] = useState<ShopAccountData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoStatus, setPhotoStatus] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [editingField, setEditingField] = useState<EditableFieldKey | null>(
    null
  );
  const [draftValue, setDraftValue] = useState("");
  const [savingField, setSavingField] = useState(false);
  const [profileStatus, setProfileStatus] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeOwnerAuth(async (firebaseUser) => {
      if (!firebaseUser) {
        if (isSigningOutRef.current) {
          return;
        }
        setLoading(false);
        router.replace("/join");
        return;
      }

      if (firebaseUser.email?.trim().toLowerCase() === publicEnv.adminEmail) {
        router.replace("/admin");
        return;
      }

      try {
        const token = await firebaseUser.getIdToken();
        let data: ShopAccountData;
        try {
          data = await getMyShop(token);
        } catch (firstErr) {
          if (firstErr instanceof ApiError && firstErr.status === 401) {
            const freshToken = await firebaseUser.getIdToken(true);
            data = await getMyShop(freshToken);
          } else {
            throw firstErr;
          }
        }
        markOwnerSessionActive(true);
        setAccount(data);
        setError(null);
      } catch (err) {
        if (
          err instanceof ApiError &&
          (err.status === 401 || err.status === 404 || err.status === 403)
        ) {
          await signOutOwner().catch(() => undefined);
          router.replace("/join");
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Could not load your shop profile."
        );
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [router]);

  useEffect(() => {
    if (!profileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setProfileOpen(false);
        setEditingField(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [profileOpen]);

  const getIdToken = useCallback(async (): Promise<string> => {
    const current = getFirebaseAuth().currentUser;
    if (!current) {
      throw new Error("Session expired. Please sign in again.");
    }
    return current.getIdToken();
  }, []);

  const handleSignOut = async () => {
    isSigningOutRef.current = true;
    setSigningOut(true);
    try {
      await signOutOwner();
    } finally {
      router.replace("/");
    }
  };

  const handleStartEdit = (fieldKey: EditableFieldKey) => {
    if (!account) return;
    setProfileStatus(null);
    setEditingField(fieldKey);

    if (fieldKey === "ownerName") {
      setDraftValue(account.user.full_name);
    } else if (fieldKey === "shopName") {
      setDraftValue(account.shop.shop_name);
    } else if (fieldKey === "whatsappNumber") {
      const raw = account.shop.whatsapp_number;
      setDraftValue(raw.startsWith("91") && raw.length === 12 ? raw.slice(2) : raw);
    } else {
      setDraftValue(account.shop.address);
    }
  };

  const handleCancelEdit = () => {
    setEditingField(null);
    setDraftValue("");
  };

  const handleSaveField = async () => {
    if (!account || !editingField) return;
    setProfileStatus(null);

    const trimmed = draftValue.trim();
    if (editingField === "ownerName" && trimmed.length < 2) {
      setProfileStatus({
        type: "error",
        message: "Owner Name must be at least 2 characters.",
      });
      return;
    }
    if (editingField === "shopName" && trimmed.length < 2) {
      setProfileStatus({
        type: "error",
        message: "Shop Name must be at least 2 characters.",
      });
      return;
    }
    if (editingField === "address" && trimmed.length < 5) {
      setProfileStatus({
        type: "error",
        message: "Shop Address must be at least 5 characters.",
      });
      return;
    }
    if (
      editingField === "whatsappNumber" &&
      !/^[6-9]\d{9}$/.test(trimmed)
    ) {
      setProfileStatus({
        type: "error",
        message: "Please enter a valid 10-digit WhatsApp mobile number.",
      });
      return;
    }

    setSavingField(true);
    try {
      const idToken = await getIdToken();
      const updated = await updateOwnerProfile(idToken, {
        [editingField]: trimmed,
      });
      setAccount(updated);
      setEditingField(null);
      setDraftValue("");
      setProfileStatus({
        type: "success",
        message: "Profile updated.",
      });
      window.setTimeout(() => setProfileStatus(null), 3000);
    } catch (err) {
      setProfileStatus({
        type: "error",
        message:
          err instanceof Error ? err.message : "Could not update profile.",
      });
    } finally {
      setSavingField(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !account) return;

    setPhotoStatus(null);

    const validationError = validateImageFile(file);
    if (validationError) {
      setPhotoStatus({
        type: "error",
        message: validationError,
      });
      return;
    }

    setUploadingPhoto(true);
    try {
      const idToken = await getIdToken();
      const uploaded = await uploadFilesToImageKitWithProgress(
        idToken,
        [file],
        `/gid-gold/shops/${account.shop.id}`
      );
      try {
        const updatedShop = await updateOwnerShopPhoto(
          idToken,
          uploaded.urls[0]
        );
        setAccount((prev) => (prev ? { ...prev, shop: updatedShop } : prev));
        setPhotoStatus({
          type: "success",
          message: "Shop profile photo saved.",
        });
      } catch (dbErr) {
        await cleanupOwnerMedia(idToken, uploaded.fileIds);
        throw dbErr;
      }
    } catch (err) {
      setPhotoStatus({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not upload shop photo.",
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!account) return;
    setPhotoStatus(null);
    setUploadingPhoto(true);
    try {
      const idToken = await getIdToken();
      const updatedShop = await updateOwnerShopPhoto(idToken, null);
      setAccount((prev) => (prev ? { ...prev, shop: updatedShop } : prev));
      setPhotoStatus({
        type: "success",
        message: "Shop profile photo removed.",
      });
    } catch (err) {
      setPhotoStatus({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not remove shop photo.",
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const isDashboardRoot = pathname === "/owner";

  return (
    <div className="relative flex flex-1 flex-col">
      {/* Owner Header */}
      <header className="sticky top-0 z-30 border-b border-[#e0ac43]/25 bg-[#1b0104]/85 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-3.5 sm:px-8">
          {isDashboardRoot ? (
            <button
              type="button"
              onClick={() => window.location.reload()}
              title="Refresh dashboard"
              className="inline-flex cursor-pointer items-center gap-2.5 text-left transition-opacity hover:opacity-90"
            >
              <Image
                src="/icons/brand-logo.png"
                alt="Gold Showroom"
                width={34}
                height={34}
                unoptimized
                className="h-8 w-8 object-contain"
              />
              <span className="font-display text-lg font-bold tracking-wide sm:text-xl gold-gradient-text">
                Gold Showroom
              </span>
            </button>
          ) : (
            <Link
              href="/owner"
              className="inline-flex items-center gap-2.5 transition-opacity hover:opacity-90"
            >
              <Image
                src="/icons/brand-logo.png"
                alt="Gold Showroom"
                width={34}
                height={34}
                unoptimized
                className="h-8 w-8 object-contain"
              />
              <span className="font-display text-lg font-bold tracking-wide sm:text-xl gold-gradient-text">
                Gold Showroom
              </span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => {
              setPhotoStatus(null);
              setProfileStatus(null);
              setEditingField(null);
              setProfileOpen(true);
            }}
            disabled={!account}
            aria-label="Open shop profile"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-[#e0ac43]/50 bg-[#320408]/90 text-[#f5cf72] transition hover:border-[#f8dc8c] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {account?.shop.photo_url ? (
              <span className="relative block h-full w-full">
                <OptimizedImage
                  src={account.shop.photo_url}
                  alt={account.shop.shop_name}
                  preset="shop"
                  version={account.shop.updated_at}
                  fill
                  sizes="40px"
                  className="object-cover"
                />
              </span>
            ) : (
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9.5" />
                <circle cx="12" cy="9.5" r="3" />
                <path d="M6.8 18.6a6.2 6.2 0 0 1 10.4 0" />
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-7 sm:px-8 sm:py-10">
        {loading && (
          <div className="rounded-2xl border border-[#e0ac43]/25 bg-[#1b0104]/70 p-8 text-center text-sm text-[#f6dd9c]">
            Loading your shop dashboard...
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-red-400/40 bg-red-950/60 p-6 text-center text-sm text-red-100">
            <p>{error}</p>
            <Link
              href="/join"
              className="mt-4 inline-block rounded-full bg-[#eab949] px-5 py-2 text-xs font-bold text-[#2b0407]"
            >
              Back to Join
            </Link>
          </div>
        )}

        {!loading && account && account.shop.is_active && children({ account, getIdToken })}

        {!loading && account && !account.shop.is_active && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="showroom-off-title"
          >
            <div className="w-full max-w-md rounded-2xl border border-[#e0ac43]/55 bg-[#1c0205] p-6 text-center text-[#fdf2d6] shadow-2xl sm:p-8">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-amber-400/50 bg-amber-500/15 text-[#f6cf6e]">
                <svg
                  viewBox="0 0 24 24"
                  className="h-7 w-7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </div>

              <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#eab949]">
                {account.shop.shop_name}
              </p>

              <h2
                id="showroom-off-title"
                className="mt-2 font-display text-lg font-bold leading-snug text-white sm:text-xl"
              >
                Your Showroom is Currently OFF , please recharge to get it back ,
                Monthly Plan - Rs.499/- Only
              </h2>

              <div className="mt-6 flex flex-col gap-3">
                <a
                  href={`https://wa.me/${publicEnv.supportWhatsapp}?text=${encodeURIComponent(
                    `Hi! My showroom "${account.shop.shop_name}" (${account.user.email}) is currently OFF. I would like to recharge the Monthly Plan (Rs.499/-).`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#168a44] px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-[#127338]"
                >
                  <span>Contact Admin on WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={signingOut}
                  className="inline-flex w-full cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-xs font-semibold text-stone-200 transition hover:border-red-400/50 hover:text-white disabled:opacity-60"
                >
                  {signingOut ? "Signing out..." : "Sign Out"}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Right-Side Profile Sidebar */}
      {profileOpen && account && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-sidebar-title"
        >
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={() => {
              setProfileOpen(false);
              setEditingField(null);
            }}
            aria-hidden="true"
          />

          <aside className="relative z-10 flex h-full w-full max-w-sm flex-col border-l border-[#e0ac43]/30 bg-[#1c0205] text-[#fdf2d6] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e0ac43]/20 px-6 py-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#e8be5a]">
                  Shop Profile
                </p>
                <h2
                  id="profile-sidebar-title"
                  className="font-display text-lg font-bold text-white"
                >
                  {account.shop.shop_name}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  setEditingField(null);
                }}
                aria-label="Close profile sidebar"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/5 text-stone-300 transition hover:border-[#e0ac43]/60 hover:text-white"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-6">
              {profileStatus && (
                <div
                  role={profileStatus.type === "error" ? "alert" : "status"}
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    profileStatus.type === "error"
                      ? "border-red-400/40 bg-red-950/60 text-red-200"
                      : "border-emerald-400/40 bg-emerald-950/60 text-emerald-200"
                  }`}
                >
                  {profileStatus.message}
                </div>
              )}

              <ProfileFieldCard
                fieldKey="ownerName"
                label="Owner Name"
                displayValue={account.user.full_name}
                isEditing={editingField === "ownerName"}
                draftValue={draftValue}
                saving={savingField}
                onStartEdit={handleStartEdit}
                onDraftChange={setDraftValue}
                onSave={() => void handleSaveField()}
                onCancel={handleCancelEdit}
              />

              <ProfileFieldCard
                fieldKey="shopName"
                label="Shop Name"
                displayValue={account.shop.shop_name}
                isEditing={editingField === "shopName"}
                draftValue={draftValue}
                saving={savingField}
                onStartEdit={handleStartEdit}
                onDraftChange={setDraftValue}
                onSave={() => void handleSaveField()}
                onCancel={handleCancelEdit}
              />

              {/* Shop Profile Photo Upload (right below Shop Name) */}
              <div className="rounded-xl border border-[#e0ac43]/35 bg-[#2a0408]/85 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#e3b54e]">
                  Shop Profile
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />

                <div className="mt-3 flex items-center gap-3.5">
                  <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#e0ac43]/50 bg-[#1a0205]">
                    {account.shop.photo_url ? (
                      <OptimizedImage
                        src={account.shop.photo_url}
                        alt={account.shop.shop_name}
                        preset="shop"
                        version={account.shop.updated_at}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    ) : (
                      <svg
                        viewBox="0 0 24 24"
                        className="h-7 w-7 text-[#e3b54e]/75"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        aria-hidden="true"
                      >
                        <path d="M3 9l1.5-5h15L21 9" />
                        <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
                        <path d="M5 11v9h14v-9" />
                      </svg>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col gap-2">
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[linear-gradient(180deg,#f2cd74_0%,#d7a23b_100%)] px-3.5 py-2 text-xs font-bold text-[#2b0407] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {uploadingPhoto
                        ? "Uploading..."
                        : account.shop.photo_url
                        ? "Change Shop Photo"
                        : "Upload Shop Photo"}
                    </button>

                    {account.shop.photo_url && (
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => void handleRemovePhoto()}
                        className="cursor-pointer text-left text-[11px] font-medium text-stone-400 underline underline-offset-2 transition hover:text-red-300 disabled:opacity-60"
                      >
                        Remove photo
                      </button>
                    )}
                  </div>
                </div>

                {photoStatus && (
                  <p
                    role={photoStatus.type === "error" ? "alert" : "status"}
                    className={`mt-2.5 text-xs font-medium ${
                      photoStatus.type === "error"
                        ? "text-red-300"
                        : "text-emerald-300"
                    }`}
                  >
                    {photoStatus.message}
                  </p>
                )}
              </div>

              <ProfileFieldCard
                fieldKey="whatsappNumber"
                label="WhatsApp Number"
                displayValue={`+${account.shop.whatsapp_number}`}
                isEditing={editingField === "whatsappNumber"}
                draftValue={draftValue}
                saving={savingField}
                isPhone
                onStartEdit={handleStartEdit}
                onDraftChange={setDraftValue}
                onSave={() => void handleSaveField()}
                onCancel={handleCancelEdit}
              />

              <ProfileFieldCard
                fieldKey="address"
                label="Shop Address"
                displayValue={account.shop.address}
                isEditing={editingField === "address"}
                draftValue={draftValue}
                saving={savingField}
                multiline
                onStartEdit={handleStartEdit}
                onDraftChange={setDraftValue}
                onSave={() => void handleSaveField()}
                onCancel={handleCancelEdit}
              />
            </div>

            <div className="border-t border-[#e0ac43]/20 p-6">
              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleSignOut()}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-red-400/40 bg-red-950/60 px-4 py-3 text-sm font-semibold text-red-100 transition hover:bg-red-900/70 disabled:opacity-60"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
