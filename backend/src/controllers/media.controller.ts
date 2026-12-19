import { NextFunction, Request, Response } from "express";
import {
  deleteImageKitFiles,
  getImageKitAuthParams
} from "../services/imagekit.service";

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
