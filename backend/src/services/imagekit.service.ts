import crypto from "node:crypto";
import { env } from "../config/env";
import { createHttpError } from "../utils/errors";

export interface ImageKitSignature {
  token: string;
  expire: number;
  signature: string;
}

export interface ImageKitAuthParams extends ImageKitSignature {
  publicKey: string;
  urlEndpoint: string;
  signatures: ImageKitSignature[];
}

function createSingleSignature(): ImageKitSignature {
  const token = crypto.randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 600;
  const signature = crypto
    .createHmac("sha1", env.imagekitPrivateKey)
    .update(`${token}${expire}`)
    .digest("hex");

  return { token, expire, signature };
}

export function getImageKitAuthParams(count = 1): ImageKitAuthParams {
  if (
    !env.imagekitPublicKey ||
    !env.imagekitPrivateKey ||
    !env.imagekitUrlEndpoint
  ) {
    throw createHttpError(
      "ImageKit media storage is not configured on the server.",
      503
    );
  }

  const safeCount = Math.min(Math.max(Math.trunc(count) || 1, 1), 5);
  const signatures = Array.from({ length: safeCount }, () =>
    createSingleSignature()
  );

  return {
    ...signatures[0],
    publicKey: env.imagekitPublicKey,
    urlEndpoint: env.imagekitUrlEndpoint,
    signatures
  };
}

export function validateImageKitUrl(
  rawUrl: unknown,
  fieldLabel = "Image URL"
): string {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    throw createHttpError(`${fieldLabel} is required.`, 400);
  }

  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw createHttpError(`Invalid ${fieldLabel}.`, 400);
  }

  if (parsed.protocol !== "https:") {
    throw createHttpError(`${fieldLabel} must use HTTPS.`, 400);
  }

  if (
    env.imagekitUrlEndpoint &&
    !trimmed.startsWith(env.imagekitUrlEndpoint.replace(/\/+$/, ""))
  ) {
    throw createHttpError(`${fieldLabel} must come from ImageKit.`, 400);
  }

  return trimmed;
}

/**
 * Deletes orphaned ImageKit files using server-side private key authentication.
 */
export async function deleteImageKitFiles(fileIds: string[]): Promise<number> {
  if (!env.imagekitPrivateKey || fileIds.length === 0) {
    return 0;
  }

  const uniqueIds = Array.from(
    new Set(
      fileIds
        .map((id) => id.trim())
        .filter((id) => /^[a-zA-Z0-9_-]{8,128}$/.test(id))
    )
  ).slice(0, 10);

  if (uniqueIds.length === 0) {
    return 0;
  }

  const authHeader = `Basic ${Buffer.from(`${env.imagekitPrivateKey}:`).toString("base64")}`;

  const results = await Promise.allSettled(
    uniqueIds.map((fileId) =>
      fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, {
        method: "DELETE",
        headers: { Authorization: authHeader },
        signal: AbortSignal.timeout(5000)
      })
    )
  );

  return results.filter(
    (r) => r.status === "fulfilled" && (r.value.ok || r.value.status === 404)
  ).length;
}

/**
 * Fallback server-side upload to ImageKit when direct mobile browser uploads
 * are blocked by carrier/ISP/WebAPK network drops.
 */
export async function uploadImageToImageKitFromServer(input: {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
  folder: string;
}): Promise<{ url: string; fileId: string }> {
  if (!env.imagekitPrivateKey) {
    throw createHttpError(
      "ImageKit media storage is not configured on the server.",
      503
    );
  }

  const formData = new FormData();
  const safeBlob = new Blob([new Uint8Array(input.buffer)], {
    type: input.mimeType
  });
  formData.append("file", safeBlob, input.fileName);
  formData.append("fileName", input.fileName);
  formData.append("folder", input.folder);
  formData.append("useUniqueFileName", "true");

  const authHeader = `Basic ${Buffer.from(`${env.imagekitPrivateKey}:`).toString("base64")}`;

  const response = await fetch(
    "https://upload.imagekit.io/api/v1/files/upload",
    {
      method: "POST",
      headers: {
        Authorization: authHeader
      },
      body: formData,
      signal: AbortSignal.timeout(45_000)
    }
  );

  const payload = (await response.json().catch(() => null)) as {
    url?: string;
    fileId?: string;
    message?: string;
  } | null;

  if (!response.ok || !payload?.url) {
    throw createHttpError(
      payload?.message ??
        `ImageKit upload failed with status ${response.status}.`,
      response.status >= 400 && response.status < 500 ? 400 : 502
    );
  }

  return {
    url: payload.url,
    fileId: payload.fileId ?? ""
  };
}
