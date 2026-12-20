"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

function getStandaloneSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

function subscribeStandalone(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", callback);
  window.addEventListener("appinstalled", callback);
  return () => {
    media.removeEventListener("change", callback);
    window.removeEventListener("appinstalled", callback);
  };
}

function isIosBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function InstallAppButton() {
  const isStandalone = useSyncExternalStore(
    subscribeStandalone,
    getStandaloneSnapshot,
    () => false
  );
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installedNow, setInstalledNow] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setInstalledNow(true);
      setShowGuideModal(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (isStandalone || installedNow) {
    return null;
  }

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      setInstalling(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          setInstalledNow(true);
        }
        setDeferredPrompt(null);
      } catch {
        setShowGuideModal(true);
      } finally {
        setInstalling(false);
      }
      return;
    }

    setShowGuideModal(true);
  };

  const iosDevice = showGuideModal && isIosBrowser();

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        disabled={installing}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#f2c864]/75 bg-[linear-gradient(180deg,rgba(246,207,103,0.18)_0%,rgba(216,164,49,0.12)_100%)] px-3.5 py-1.5 text-xs font-bold tracking-wide text-[#f9e1a0] shadow-[0_4px_16px_rgba(244,196,79,0.2)] backdrop-blur-xs transition hover:border-[#f8dc8d] hover:bg-[#f2c864]/25 hover:text-white active:scale-[0.98] disabled:opacity-60 sm:px-4 sm:text-[13px]"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-3.5 w-3.5 shrink-0 text-[#f6cf6e]"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M5 20h14" />
        </svg>
        <span>{installing ? "Installing..." : "Download App"}</span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#e0ac43]/55 bg-[#1c0205] p-6 text-[#fdf2d6] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#eab949]">
                  Install Gold Showroom
                </p>
                <h2
                  id="install-guide-title"
                  className="mt-0.5 font-display text-lg font-bold text-white"
                >
                  Add App to Home Screen
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close install instructions"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/5 text-stone-300 hover:text-white"
              >
                ✕
              </button>
            </div>

            {iosDevice ? (
              <ol className="mt-4 space-y-2.5 text-sm text-[#f4e4bd]">
                <li>
                  1. Tap the <strong className="text-white">Share</strong> button
                  in Safari&apos;s bottom toolbar.
                </li>
                <li>
                  2. Scroll down and tap{" "}
                  <strong className="text-white">Add to Home Screen</strong>.
                </li>
                <li>
                  3. Tap <strong className="text-white">Add</strong> to install
                  Gold Showroom.
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm text-[#f4e4bd]">
                <li>
                  1. Open your browser menu (<strong className="text-white">⋮</strong>{" "}
                  or address bar install icon).
                </li>
                <li>
                  2. Tap <strong className="text-white">Install app</strong> or{" "}
                  <strong className="text-white">Add to Home screen</strong>.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-5 w-full cursor-pointer rounded-xl bg-[linear-gradient(180deg,#f6cf67_0%,#d8a431_100%)] py-2.5 text-xs font-bold text-[#2b0407] transition hover:brightness-105"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
