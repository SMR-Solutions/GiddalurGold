import { NextFunction, Request, Response } from "express";
import {
  deleteImageKitFiles,
  getImageKitAuthParams,
  uploadImageToImageKitFromServer
} from "../services/imagekit.service";
import { createHttpError } from "../utils/errors";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp"
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export function getOwnerImageKitAuth(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  try {
    const rawCount = Number(req.query.count ?? 1);
    const auth = getImageKitAuthParams(Number.isFinite(rawCount) ? rawCount : 1);
    res.status(200).json({ success: true, data: auth });
  } catch (err) {
    next(err);
  }
}

export async function postOwnerMediaUpload(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const shopId = req.ownerContext?.shop.id;
    if (!shopId) {
      throw createHttpError("Shop owner context is required.", 403);
    }

    const rawMime = String(req.headers["content-type"] ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(rawMime)) {
      throw createHttpError("Image must be JPG, PNG, or WebP.", 400);
    }

    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw createHttpError("Image binary payload is required.", 400);
    }
    if (req.body.length > MAX_UPLOAD_BYTES) {
      throw createHttpError("Image must be 5 MB or smaller.", 400);
    }

    const rawFolderHeader = String(req.headers["x-upload-folder"] ?? "").trim();
    const shopBaseFolder = `/gid-gold/shops/${shopId}`;
    const folder =
      rawFolderHeader === shopBaseFolder ||
      rawFolderHeader.startsWith(`${shopBaseFolder}/`)
        ? rawFolderHeader
        : shopBaseFolder;

    const rawFileNameHeader = String(req.headers["x-file-name"] ?? "").trim();
    const decodedFileName = (() => {
      try {
        return decodeURIComponent(rawFileNameHeader);
      } catch {
        return rawFileNameHeader;
      }
    })();
    const safeFileName =
      decodedFileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) ||
      "jewellery-image.jpg";

    const uploaded = await uploadImageToImageKitFromServer({
      buffer: req.body,
      mimeType: rawMime,
      fileName: safeFileName,
      folder
    });

    res.status(201).json({
      success: true,
      data: uploaded
    });
  } catch (err) {
    next(err);
  }
}

export async function postOwnerMediaCleanup(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawIds = req.body?.fileIds;
    if (!Array.isArray(rawIds)) {
      res.status(200).json({ success: true, data: { deletedCount: 0 } });
      return;
    }
    const fileIds = rawIds.filter((id): id is string => typeof id === "string");
    const deletedCount = await deleteImageKitFiles(fileIds);
    res.status(200).json({ success: true, data: { deletedCount } });
  } catch (err) {
    next(err);
  }
}
