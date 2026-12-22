import {
  RetryableUploadError,
  cleanupOwnerMedia,
  getOwnerImageKitAuth,
  uploadImageToImageKitWithProgress,
  uploadImageViaBackendWithProgress,
} from "./api";

export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const UPLOAD_CONCURRENCY_LIMIT = 2;
const DIRECT_UPLOAD_RETRIES = 1;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return `"${file.name}" must be a JPG, PNG, or WebP image.`;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `"${file.name}" must be 5 MB or smaller.`;
  }
  return null;
}

export interface UploadProgressInfo {
  percent: number;
  completedFiles: number;
  totalFiles: number;
}

export interface BatchUploadResult {
  urls: string[];
  fileIds: string[];
}

/**
 * Validates all files, fetches a single batch of ImageKit signatures, uploads
 * original files directly to ImageKit concurrently (bounded concurrency), tracks
 * progress, and cleans up partial uploads if any file fails.
 */
export async function uploadFilesToImageKitWithProgress(
  idToken: string,
  files: File[],
  folder: string,
  onProgress?: (info: UploadProgressInfo) => void
): Promise<BatchUploadResult> {
  if (files.length === 0) {
    return { urls: [], fileIds: [] };
  }

  for (const file of files) {
    const validationError = validateImageFile(file);
    if (validationError) {
      throw new Error(validationError);
    }
  }

  const auth = await getOwnerImageKitAuth(idToken, files.length);
  const signatures =
    auth.signatures && auth.signatures.length >= files.length
      ? auth.signatures
      : [
          {
            token: auth.token,
            expire: auth.expire,
            signature: auth.signature,
          },
        ];

  const totalBytes = files.reduce((sum, f) => sum + Math.max(f.size, 1), 0);
  const loadedPerFile = files.map(() => 0);
  const results: Array<{ url: string; fileId: string } | null> = files.map(
    () => null
  );
  let completedFiles = 0;

  const emitProgress = () => {
    const loadedSum = loadedPerFile.reduce((sum, v) => sum + v, 0);
    const percent = Math.min(
      100,
      Math.round((loadedSum / totalBytes) * 100)
    );
    onProgress?.({
      percent,
      completedFiles,
      totalFiles: files.length,
    });
  };

  emitProgress();

  let cursor = 0;
  const workerCount = Math.min(UPLOAD_CONCURRENCY_LIMIT, files.length);

  const runWorker = async () => {
    while (cursor < files.length) {
      const idx = cursor;
      cursor += 1;
      const file = files[idx];
      let sig = signatures[idx];
      let uploaded: { url: string; fileId: string } | null = null;
      let directNetworkError: unknown = null;

      for (let attempt = 0; attempt <= DIRECT_UPLOAD_RETRIES; attempt += 1) {
        try {
          if (attempt > 0) {
            loadedPerFile[idx] = 0;
            emitProgress();
            await sleep(400);
            const freshAuth = await getOwnerImageKitAuth(idToken, 1);
            sig = freshAuth.signatures?.[0] ?? freshAuth;
          }

          uploaded = await uploadImageToImageKitWithProgress(
            sig,
            auth.publicKey,
            file,
            folder,
            (loaded) => {
              loadedPerFile[idx] = Math.min(loaded, file.size);
              emitProgress();
            }
          );
          break;
        } catch (err) {
          if (!(err instanceof RetryableUploadError)) {
            throw err;
          }
          directNetworkError = err;
        }
      }

      if (!uploaded) {
        // Fallback via backend relay when direct mobile connection to upload.imagekit.io drops
        loadedPerFile[idx] = 0;
        emitProgress();
        try {
          uploaded = await uploadImageViaBackendWithProgress(
            idToken,
            file,
            folder,
            (loaded) => {
              loadedPerFile[idx] = Math.min(loaded, file.size);
              emitProgress();
            }
          );
        } catch (fallbackErr) {
          throw fallbackErr ?? directNetworkError;
        }
      }

      loadedPerFile[idx] = file.size;
      completedFiles += 1;
      results[idx] = uploaded;
      emitProgress();
    }
  };

  try {
    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  } catch (err) {
    const partialIds = results
      .map((r) => r?.fileId)
      .filter((id): id is string => Boolean(id));
    if (partialIds.length > 0) {
      await cleanupOwnerMedia(idToken, partialIds);
    }
    throw err;
  }

  return {
    urls: results.map((r) => r!.url),
    fileIds: results
      .map((r) => r?.fileId ?? "")
      .filter((id) => Boolean(id)),
  };
}

export async function uploadFilesToImageKit(
  idToken: string,
  files: File[],
  folder: string
): Promise<string[]> {
  const { urls } = await uploadFilesToImageKitWithProgress(
    idToken,
    files,
    folder
  );
  return urls;
}
