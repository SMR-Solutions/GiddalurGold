import { publicEnv } from "./env";
import {
  fetchPublicSWR,
  getCachedPublicData,
  invalidatePublicClientCache,
  setCachedPublicData,
} from "./publicDataCache";

export interface HealthResponse {
  status: "ok" | "degraded";
  service: string;
  timestamp: string;
  uptimeSeconds: number;
  database: {
    configured: boolean;
    connected: boolean;
  };
}

export interface TodayRatesResponse {
  gold24kPerGram: number;
  gold22kPerGram: number;
  silverPerGram: number;
  currency: "INR";
  unit: "gm";
  source: "live" | "fallback" | "admin";
  updatedAt: string;
}

export interface AdminShopSummary {
  id: string;
  shop_name: string;
  slug: string;
  address: string;
  whatsapp_number: string;
  photo_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  owner_id: string;
  owner_name: string;
  owner_email: string;
  category_count: number;
  item_count: number;
}

export interface AdminOverviewResponse {
  rates: TodayRatesResponse;
  shops: AdminShopSummary[];
}

export interface ShopOwnerUser {
  id: string;
  firebase_uid: string;
  email: string;
  full_name: string;
  role: "shop_owner" | "customer" | "admin";
  created_at: string;
  updated_at: string;
}

export interface ShopProfile {
  id: string;
  owner_id: string;
  shop_name: string;
  slug: string;
  address: string;
  whatsapp_number: string;
  photo_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RegisterShopPayload {
  ownerName: string;
  shopName: string;
  address: string;
  whatsappNumber: string;
}

export interface ShopAccountData {
  user: ShopOwnerUser;
  shop: ShopProfile;
  alreadyRegistered?: boolean;
}

export interface CategoryRecord {
  id: string;
  shop_id: string;
  name: string;
  image_url: string | null;
  item_count: number;
  created_at: string;
  updated_at: string;
}

export interface ItemRecord {
  id: string;
  shop_id: string;
  category_id: string;
  category_name: string;
  title: string;
  description: string | null;
  images: string[];
  created_at: string;
  updated_at: string;
}

export interface PublicShopListItem {
  id: string;
  shop_name: string;
  slug: string;
  photo_url: string | null;
  updated_at: string;
}

export interface PublicShowroomItem {
  id: string;
  category_id: string;
  category_name: string;
  title: string;
  description: string | null;
  images: string[];
  created_at: string;
  updated_at?: string;
}

export interface PublicShopItemDetail {
  shop: {
    id: string;
    shop_name: string;
    slug: string;
    address: string;
    whatsapp_number: string;
    photo_url: string | null;
    updated_at?: string;
  };
  item: PublicShowroomItem;
  relatedItems: PublicShowroomItem[];
}

export interface PublicShowroomData {
  shop: {
    id: string;
    shop_name: string;
    slug: string;
    address: string;
    whatsapp_number: string;
    photo_url: string | null;
    updated_at?: string;
  };
  categories: Array<{
    id: string;
    name: string;
    image_url: string | null;
    updated_at?: string;
  }>;
  items: PublicShowroomItem[];
}

export interface ImageKitSignature {
  token: string;
  expire: number;
  signature: string;
}

export interface ImageKitAuthParams extends ImageKitSignature {
  publicKey: string;
  urlEndpoint: string;
  signatures?: ImageKitSignature[];
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function fetchWithRetry(
  url: string,
  init?: RequestInit
): Promise<Response> {
  const method = (init?.method ?? "GET").toUpperCase();
  const maxAttempts = method === "GET" ? 2 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fetch(url, init);
    } catch (err) {
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        continue;
      }
      throw new ApiError(
        err instanceof Error && err.message !== "Failed to fetch"
          ? err.message
          : "Unable to reach the server. Please check your internet connection and try again.",
        0
      );
    }
  }

  throw new ApiError("Network request failed.", 0);
}

async function parseApiJson<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as {
    success?: boolean;
    data?: T;
    error?: { message?: string };
  } | null;

  if (!response.ok || !payload?.success || payload.data === undefined) {
    throw new ApiError(
      payload?.error?.message ?? `Request failed with status ${response.status}`,
      response.status
    );
  }

  return payload.data;
}

export async function getBackendHealth(): Promise<HealthResponse> {
  const response = await fetchWithRetry(`${publicEnv.apiBaseUrl}/health`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`);
  }

  return response.json() as Promise<HealthResponse>;
}

export async function getTodayRates(
  onUpdate?: (data: TodayRatesResponse) => void
): Promise<TodayRatesResponse> {
  return fetchPublicSWR(
    "public:rates",
    async () => {
      const response = await fetchWithRetry(`${publicEnv.apiBaseUrl}/rates/today`, {
        cache: "no-store",
      });
      return parseApiJson<TodayRatesResponse>(response);
    },
    onUpdate,
    15_000
  );
}

export async function registerShop(
  idToken: string,
  payload: RegisterShopPayload
): Promise<ShopAccountData> {
  const response = await fetchWithRetry(`${publicEnv.apiBaseUrl}/shops/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await parseApiJson<ShopAccountData>(response);
  invalidatePublicClientCache(data.shop.slug);
  return data;
}

export async function getMyShop(idToken: string): Promise<ShopAccountData> {
  const response = await fetchWithRetry(`${publicEnv.apiBaseUrl}/shops/me`, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
    cache: "no-store",
  });

  return parseApiJson<ShopAccountData>(response);
}

export async function getPublicShops(
  onUpdate?: (data: PublicShopListItem[]) => void
): Promise<PublicShopListItem[]> {
  return fetchPublicSWR(
    "public:shops",
    async () => {
      const response = await fetchWithRetry(`${publicEnv.apiBaseUrl}/shops/public`);
      return parseApiJson<PublicShopListItem[]>(response);
    },
    onUpdate
  );
}

export async function getPublicShowroom(
  slug: string,
  onUpdate?: (data: PublicShowroomData) => void
): Promise<PublicShowroomData> {
  const normalized = slug.toLowerCase().trim();
  return fetchPublicSWR(
    `public:shop:${normalized}`,
    async () => {
      const response = await fetchWithRetry(
        `${publicEnv.apiBaseUrl}/shops/public/${encodeURIComponent(normalized)}`
      );
      return parseApiJson<PublicShowroomData>(response);
    },
    onUpdate
  );
}

export function getSeededShopItemFromCache(
  slug: string,
  itemId: string
): PublicShopItemDetail | null {
  const normalized = slug.toLowerCase().trim();
  const cachedDetail = getCachedPublicData<PublicShopItemDetail>(
    `public:item:${normalized}:${itemId}`
  );
  if (cachedDetail) {
    return cachedDetail;
  }

  const cachedShowroom = getCachedPublicData<PublicShowroomData>(
    `public:shop:${normalized}`
  );
  if (!cachedShowroom) {
    return null;
  }

  const matchedItem = cachedShowroom.items.find((entry) => entry.id === itemId);
  if (!matchedItem) {
    return null;
  }

  const seeded: PublicShopItemDetail = {
    shop: cachedShowroom.shop,
    item: matchedItem,
    relatedItems: cachedShowroom.items.filter(
      (entry) =>
        entry.category_id === matchedItem.category_id &&
        entry.id !== matchedItem.id
    ),
  };
  setCachedPublicData(`public:item:${normalized}:${itemId}`, seeded);
  return seeded;
}

export async function getPublicShopItem(
  slug: string,
  itemId: string,
  onUpdate?: (data: PublicShopItemDetail) => void
): Promise<PublicShopItemDetail> {
  const normalized = slug.toLowerCase().trim();
  return fetchPublicSWR(
    `public:item:${normalized}:${itemId}`,
    async () => {
      const response = await fetchWithRetry(
        `${publicEnv.apiBaseUrl}/shops/public/${encodeURIComponent(normalized)}/items/${encodeURIComponent(itemId)}`
      );
      return parseApiJson<PublicShopItemDetail>(response);
    },
    onUpdate
  );
}

export async function getOwnerCategories(
  idToken: string
): Promise<CategoryRecord[]> {
  const response = await fetchWithRetry(
    `${publicEnv.apiBaseUrl}/owner/categories`,
    {
      headers: { Authorization: `Bearer ${idToken}` },
      cache: "no-store",
    }
  );

  return parseApiJson<CategoryRecord[]>(response);
}

export async function createOwnerCategory(
  idToken: string,
  payload: { name: string; imageUrl: string }
): Promise<CategoryRecord> {
  const response = await fetchWithRetry(`${publicEnv.apiBaseUrl}/owner/categories`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await parseApiJson<CategoryRecord>(response);
  invalidatePublicClientCache();
  return data;
}

export async function updateOwnerCategory(
  idToken: string,
  categoryId: string,
  payload: { name: string; imageUrl?: string }
): Promise<CategoryRecord> {
  const response = await fetchWithRetry(
    `${publicEnv.apiBaseUrl}/owner/categories/${encodeURIComponent(categoryId)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    }
  );

  const data = await parseApiJson<CategoryRecord>(response);
  invalidatePublicClientCache();
  return data;
}

export async function deleteOwnerCategory(
  idToken: string,
  categoryId: string
): Promise<{ id: string }> {
  const response = await fetchWithRetry(
    `${publicEnv.apiBaseUrl}/owner/categories/${encodeURIComponent(categoryId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${idToken}` },
    }
  );

  const data = await parseApiJson<{ id: string }>(response);
  invalidatePublicClientCache();
  return data;
}

export async function getOwnerItems(
  idToken: string,
  categoryId?: string
): Promise<ItemRecord[]> {
  const params = new URLSearchParams();
  if (categoryId && categoryId !== "all") {
    params.set("categoryId", categoryId);
  }
  const qs = params.toString();
  const response = await fetchWithRetry(
    `${publicEnv.apiBaseUrl}/owner/items${qs ? `?${qs}` : ""}`,
    {
      headers: { Authorization: `Bearer ${idToken}` },
      cache: "no-store",
    }
  );

  return parseApiJson<ItemRecord[]>(response);
}

export async function createOwnerItem(
  idToken: string,
  payload: {
    categoryId: string;
    title: string;
    description?: string | null;
    images: string[];
  }
): Promise<ItemRecord> {
  const response = await fetchWithRetry(`${publicEnv.apiBaseUrl}/owner/items`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await parseApiJson<ItemRecord>(response);
  invalidatePublicClientCache();
  return data;
}

export async function updateOwnerItem(
  idToken: string,
  itemId: string,
  payload: {
    categoryId: string;
    title: string;
    description?: string | null;
    images: string[];
  }
): Promise<ItemRecord> {
  const response = await fetchWithRetry(
    `${publicEnv.apiBaseUrl}/owner/items/${encodeURIComponent(itemId)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    }
  );

  const data = await parseApiJson<ItemRecord>(response);
  invalidatePublicClientCache();
  return data;
}

export async function deleteOwnerItem(
  idToken: string,
  itemId: string
): Promise<{ id: string }> {
  const response = await fetchWithRetry(
    `${publicEnv.apiBaseUrl}/owner/items/${encodeURIComponent(itemId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${idToken}` },
    }
  );

  const data = await parseApiJson<{ id: string }>(response);
  invalidatePublicClientCache();
  return data;
}

export async function getOwnerImageKitAuth(
  idToken: string,
  count = 1
): Promise<ImageKitAuthParams> {
  const response = await fetchWithRetry(
    `${publicEnv.apiBaseUrl}/owner/imagekit-auth?count=${encodeURIComponent(String(count))}`,
    {
      headers: { Authorization: `Bearer ${idToken}` },
      cache: "no-store",
    }
  );

  return parseApiJson<ImageKitAuthParams>(response);
}

export async function cleanupOwnerMedia(
  idToken: string,
  fileIds: string[]
): Promise<void> {
  if (fileIds.length === 0) return;
  await fetch(`${publicEnv.apiBaseUrl}/owner/media/cleanup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ fileIds }),
  }).catch(() => undefined);
}

export class RetryableUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RetryableUploadError";
  }
}

export async function uploadImageToImageKitWithProgress(
  sig: ImageKitSignature,
  publicKey: string,
  file: File,
  folder: string,
  onProgress?: (loadedBytes: number, totalBytes: number) => void
): Promise<{ url: string; fileId: string }> {
  // Materialize content-URI File handles (Android/iOS photo pickers) into memory
  // before starting XHR so OS backgrounding/picker cleanup doesn't break the read.
  let uploadBlob: Blob = file;
  try {
    const buffer = await file.arrayBuffer();
    uploadBlob = new Blob([buffer], { type: file.type || "image/jpeg" });
  } catch {
    uploadBlob = file;
  }

  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append("file", uploadBlob, file.name || "jewellery-image.jpg");
    formData.append("fileName", file.name || "jewellery-image.jpg");
    formData.append("publicKey", publicKey);
    formData.append("signature", sig.signature);
    formData.append("expire", String(sig.expire));
    formData.append("token", sig.token);
    formData.append("folder", folder);
    formData.append("useUniqueFileName", "true");

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "https://upload.imagekit.io/api/v1/files/upload", true);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(event.loaded, event.total);
      }
    };

    xhr.onload = () => {
      try {
        const payload = JSON.parse(xhr.responseText || "{}") as {
          url?: string;
          fileId?: string;
          message?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && payload.url) {
          onProgress?.(file.size, file.size);
          resolve({
            url: payload.url,
            fileId: payload.fileId ?? "",
          });
          return;
        }
        const message =
          payload.message ?? `Image upload failed with status ${xhr.status}`;
        if (xhr.status === 429 || xhr.status >= 500) {
          reject(new RetryableUploadError(message));
          return;
        }
        reject(new Error(message));
      } catch {
        const message = `Image upload failed with status ${xhr.status}`;
        if (xhr.status === 429 || xhr.status >= 500) {
          reject(new RetryableUploadError(message));
          return;
        }
        reject(new Error(message));
      }
    };

    xhr.onerror = () => {
      reject(
        new RetryableUploadError(
          "Network error while uploading image to ImageKit."
        )
      );
    };

    xhr.ontimeout = () => {
      reject(
        new RetryableUploadError(
          "Image upload timed out. Please check your connection and try again."
        )
      );
    };

    xhr.timeout = 60_000;
    xhr.send(formData);
  });
}

export async function uploadImageViaBackendWithProgress(
  idToken: string,
  file: File,
  folder: string,
  onProgress?: (loadedBytes: number, totalBytes: number) => void
): Promise<{ url: string; fileId: string }> {
  let uploadBlob: Blob = file;
  try {
    const buffer = await file.arrayBuffer();
    uploadBlob = new Blob([buffer], { type: file.type || "image/jpeg" });
  } catch {
    uploadBlob = file;
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${publicEnv.apiBaseUrl}/owner/media/upload`, true);
    xhr.setRequestHeader("Authorization", `Bearer ${idToken}`);
    xhr.setRequestHeader("Content-Type", file.type || "image/jpeg");
    xhr.setRequestHeader(
      "X-File-Name",
      encodeURIComponent(file.name || "jewellery-image.jpg")
    );
    xhr.setRequestHeader("X-Upload-Folder", folder);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(event.loaded, event.total);
      }
    };

    xhr.onload = () => {
      try {
        const payload = JSON.parse(xhr.responseText || "{}") as {
          success?: boolean;
          data?: { url: string; fileId: string };
          error?: { message?: string };
        };
        if (
          xhr.status >= 200 &&
          xhr.status < 300 &&
          payload.success &&
          payload.data?.url
        ) {
          onProgress?.(file.size, file.size);
          resolve(payload.data);
          return;
        }
        const message =
          payload.error?.message ??
          `Image upload failed with status ${xhr.status}`;
        reject(new Error(message));
      } catch {
        reject(new Error(`Image upload failed with status ${xhr.status}`));
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          "Network error while uploading image. Please check your internet connection and try again."
        )
      );
    };

    xhr.ontimeout = () => {
      reject(new Error("Image upload timed out. Please try again."));
    };

    xhr.timeout = 60_000;
    xhr.send(uploadBlob);
  });
}

export async function uploadImageToImageKit(
  auth: ImageKitAuthParams,
  file: File,
  folder: string
): Promise<{ url: string; fileId: string }> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("fileName", file.name);
  formData.append("publicKey", auth.publicKey);
  formData.append("signature", auth.signature);
  formData.append("expire", String(auth.expire));
  formData.append("token", auth.token);
  formData.append("folder", folder);
  formData.append("useUniqueFileName", "true");

  const response = await fetch(
    "https://upload.imagekit.io/api/v1/files/upload",
    {
      method: "POST",
      body: formData,
    }
  );

  const payload = (await response.json().catch(() => null)) as {
    url?: string;
    fileId?: string;
    message?: string;
  } | null;

  if (!response.ok || !payload?.url) {
    throw new Error(
      payload?.message ?? `Image upload failed with status ${response.status}`
    );
  }

  return {
    url: payload.url,
    fileId: payload.fileId ?? "",
  };
}

export async function updateOwnerProfile(
  idToken: string,
  payload: {
    ownerName?: string;
    shopName?: string;
    whatsappNumber?: string;
    address?: string;
  }
): Promise<ShopAccountData> {
  const response = await fetchWithRetry(`${publicEnv.apiBaseUrl}/owner/profile`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await parseApiJson<ShopAccountData>(response);
  invalidatePublicClientCache(payload.shopName ? undefined : data.shop.slug);
  return data;
}

export async function updateOwnerShopPhoto(
  idToken: string,
  photoUrl: string | null
): Promise<ShopProfile> {
  const response = await fetchWithRetry(
    `${publicEnv.apiBaseUrl}/owner/shop-photo`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ photoUrl }),
    }
  );

  const data = await parseApiJson<ShopProfile>(response);
  invalidatePublicClientCache(data.slug);
  return data;
}

export async function getAdminOverview(
  idToken: string
): Promise<AdminOverviewResponse> {
  const response = await fetchWithRetry(`${publicEnv.apiBaseUrl}/admin/overview`, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
    cache: "no-store",
  });

  return parseApiJson<AdminOverviewResponse>(response);
}

export async function updateAdminRates(
  idToken: string,
  payload: { gold24kPerGram: number; silverPerGram: number }
): Promise<TodayRatesResponse> {
  const response = await fetchWithRetry(`${publicEnv.apiBaseUrl}/admin/rates`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await parseApiJson<TodayRatesResponse>(response);
  invalidatePublicClientCache();
  setCachedPublicData("public:rates", data);
  return data;
}

export async function updateAdminShopStatus(
  idToken: string,
  shopId: string,
  isActive: boolean
): Promise<AdminShopSummary> {
  const response = await fetchWithRetry(
    `${publicEnv.apiBaseUrl}/admin/shops/${encodeURIComponent(shopId)}/status`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ isActive }),
    }
  );

  const data = await parseApiJson<AdminShopSummary>(response);
  invalidatePublicClientCache(data.slug);
  return data;
}
