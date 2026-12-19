"use client";

import { useEffect } from "react";

export function PwaManager() {
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-allow-zoom="true"]')) return;
      e.preventDefault();
    };

    const handleGestureStart = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-allow-zoom="true"]')) return;
      e.preventDefault();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key === "+" || e.key === "-" || e.key === "=" || e.key === "0")
      ) {
        const target = e.target as HTMLElement | null;
        if (target?.closest('[data-allow-zoom="true"]')) return;
        e.preventDefault();
      }
    };

    window.addEventListener("wheel", handleWheel, { passive: false });
    document.addEventListener("gesturestart", handleGestureStart, {
      passive: false,
    });
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("wheel", handleWheel);
      document.removeEventListener("gesturestart", handleGestureStart);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return null;
}
