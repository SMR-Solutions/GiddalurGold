"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { publicEnv } from "@/lib/env";
import {
  isOwnerSessionMarkedActive,
  subscribeOwnerAuth,
} from "@/lib/firebase";

const PWA_BOOT_KEY = "gid-gold:pwa-booted";

function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

export function HomeOwnerButton() {
  const router = useRouter();
  const [roleTarget, setRoleTarget] = useState<"admin" | "owner" | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeOwnerAuth((firebaseUser) => {
      if (!firebaseUser) {
        setRoleTarget(null);
        return;
      }

      const isAdmin =
        firebaseUser.email?.trim().toLowerCase() === publicEnv.adminEmail;
      const target = isAdmin ? "admin" : "owner";
      setRoleTarget(target);

      if (typeof window === "undefined") return;

      const alreadyBooted = window.sessionStorage.getItem(PWA_BOOT_KEY) === "1";
      window.sessionStorage.setItem(PWA_BOOT_KEY, "1");

      if (
        isOwnerSessionMarkedActive() &&
        isStandalonePwa() &&
        !alreadyBooted
      ) {
        router.replace(isAdmin ? "/admin" : "/owner");
      }
    });

    return () => unsubscribe();
  }, [router]);

  if (!roleTarget) {
    return null;
  }

  const isAdmin = roleTarget === "admin";

  return (
    <Link
      href={isAdmin ? "/admin" : "/owner"}
      className="inline-flex items-center gap-1.5 rounded-full border border-[#e0ac43]/55 bg-[#2a0408]/90 px-2.5 py-1.5 text-xs font-semibold text-[#f9e1a0] shadow-xs transition hover:border-[#f4cd71] hover:text-white sm:px-3"
    >
      <span
        aria-hidden="true"
        className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]"
      />
      <span className="sm:hidden">{isAdmin ? "Admin" : "Dashboard"}</span>
      <span className="hidden sm:inline">
        {isAdmin ? "Admin Panel" : "Owner Dashboard"}
      </span>
    </Link>
  );
}

export function FooterOwnerAction() {
  const [roleTarget, setRoleTarget] = useState<"admin" | "owner" | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeOwnerAuth((firebaseUser) => {
      if (!firebaseUser) {
        setRoleTarget(null);
        return;
      }
      const isAdmin =
        firebaseUser.email?.trim().toLowerCase() === publicEnv.adminEmail;
      setRoleTarget(isAdmin ? "admin" : "owner");
    });
    return () => unsubscribe();
  }, []);

  if (roleTarget === "admin") {
    return (
      <div className="mt-6 flex flex-col items-center">
        <p className="text-xs text-[#f2dfb0]/90 sm:text-sm">
          Signed in as Admin
        </p>
        <Link
          href="/admin"
          className="mt-2.5 inline-flex items-center gap-2 rounded-xl bg-[linear-gradient(180deg,#f6cf67_0%,#d8a431_100%)] px-6 py-2.5 text-sm font-bold tracking-wider text-[#2b0407] shadow-[0_6px_18px_rgba(0,0,0,0.4)] transition hover:brightness-105 active:scale-[0.98]"
        >
          <span>Admin Panel</span>
        </Link>
      </div>
    );
  }

  if (roleTarget === "owner") {
    return (
      <div className="mt-6 flex flex-col items-center">
        <p className="text-xs text-[#f2dfb0]/90 sm:text-sm">
          Signed in as Shop Owner
        </p>
        <Link
          href="/owner"
          className="mt-2.5 inline-flex items-center gap-2 rounded-xl bg-[linear-gradient(180deg,#f6cf67_0%,#d8a431_100%)] px-6 py-2.5 text-sm font-bold tracking-wider text-[#2b0407] shadow-[0_6px_18px_rgba(0,0,0,0.4)] transition hover:brightness-105 active:scale-[0.98]"
        >
          <span>Owner Dashboard</span>
        </Link>
      </div>
    );
  }

  return (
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
  );
}
