"use client";

import { useSyncExternalStore } from "react";

export interface SavedJewelleryItem {
  id: string;
  shopSlug: string;
  shopName: string;
  shopPhotoUrl?: string | null;
  whatsappNumber: string;
  title: string;
  categoryName: string;
  imageUrl: string | null;
  savedAt: string;
}

const STORAGE_KEY = "gid-gold:saved-items";
const CHANGE_EVENT = "gid-gold:saved-updated";
const EMPTY_LIST: SavedJewelleryItem[] = [];

let cachedRaw: string | null = null;
let cachedParsed: SavedJewelleryItem[] = EMPTY_LIST;

function readSavedItemsSnapshot(): SavedJewelleryItem[] {
  if (typeof window === "undefined") {
    return EMPTY_LIST;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedParsed;
    }

    cachedRaw = raw;
    if (!raw) {
      cachedParsed = EMPTY_LIST;
      return cachedParsed;
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedParsed = EMPTY_LIST;
      return cachedParsed;
    }

    cachedParsed = parsed.filter(
      (entry): entry is SavedJewelleryItem =>
        typeof entry === "object" &&
        entry !== null &&
        typeof entry.id === "string" &&
        typeof entry.shopSlug === "string" &&
        typeof entry.title === "string"
    );
    return cachedParsed;
  } catch {
    return EMPTY_LIST;
  }
}

function writeSavedItems(items: SavedJewelleryItem[]): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(items);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedParsed = items;
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

function subscribe(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handleStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY) {
      callback();
    }
  };
  const handleCustom = () => callback();

  window.addEventListener("storage", handleStorage);
  window.addEventListener(CHANGE_EVENT, handleCustom);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(CHANGE_EVENT, handleCustom);
  };
}

export function toggleSavedItem(item: Omit<SavedJewelleryItem, "savedAt">): boolean {
  const current = readSavedItemsSnapshot();
  const exists = current.some((entry) => entry.id === item.id);

  if (exists) {
    writeSavedItems(current.filter((entry) => entry.id !== item.id));
    return false;
  }

  const next: SavedJewelleryItem[] = [
    { ...item, savedAt: new Date().toISOString() },
    ...current,
  ];
  writeSavedItems(next);
  return true;
}

export function removeSavedItem(itemId: string): void {
  const current = readSavedItemsSnapshot();
  writeSavedItems(current.filter((entry) => entry.id !== itemId));
}

export function clearAllSavedItems(): void {
  writeSavedItems([]);
}

export function useSavedItems(): SavedJewelleryItem[] {
  return useSyncExternalStore(
    subscribe,
    readSavedItemsSnapshot,
    () => EMPTY_LIST
  );
}
