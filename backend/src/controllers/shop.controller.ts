import { NextFunction, Request, Response } from "express";
import { invalidateOwnerContextCache } from "../middleware/requireShopOwner";
import {
  getPublicShopBySlug,
  getPublicShopItemById,
  getShopByFirebaseUid,
  listPublicShops,
  registerShopOwner,
  updateOwnerProfile,
  updateShopPhoto
} from "../services/shop.service";
import { assertValidUuid } from "../utils/errors";

interface RegisterShopBody {
  ownerName?: unknown;
  shopName?: unknown;
  address?: unknown;
  whatsappNumber?: unknown;
}

function readTrimmedString(value: unknown, fieldLabel: string, minLen = 2): string {
  if (typeof value !== "string" || value.trim().length < minLen) {
    const err = new Error(
      `${fieldLabel} is required (minimum ${minLen} characters).`
    ) as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }
  return value.trim();
}

export async function registerShop(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authUser = req.authUser;
    if (!authUser) {
      res.status(401).json({
        success: false,
        error: { message: "Authentication required." }
      });
      return;
    }

    const body = (req.body ?? {}) as RegisterShopBody;
    const ownerName = readTrimmedString(body.ownerName, "Owner Name", 2);
    const shopName = readTrimmedString(body.shopName, "Shop Name", 2);
    const address = readTrimmedString(body.address, "Shop Address", 5);
    const whatsappNumber = readTrimmedString(
      body.whatsappNumber,
      "WhatsApp Number",
      10
    );

    const result = await registerShopOwner({
      firebaseUid: authUser.uid,
      email: authUser.email,
      ownerName,
      shopName,
      address,
      whatsappNumber
    });

    res.status(result.alreadyRegistered ? 200 : 201).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyShop(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authUser = req.authUser;
    if (!authUser) {
      res.status(401).json({
        success: false,
        error: { message: "Authentication required." }
      });
      return;
    }

    const result = await getShopByFirebaseUid(authUser.uid);
    if (!result) {
      res.status(404).json({
        success: false,
        error: {
          message: "No shop account found for this Google account."
        }
      });
      return;
    }

    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
}

export async function getPublicShops(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const shops = await listPublicShops();
    res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
    res.status(200).json({
      success: true,
      data: shops
    });
  } catch (err) {
    next(err);
  }
}

export async function getPublicShop(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const slug = String(req.params.slug ?? "").trim();
    if (!slug) {
      res.status(400).json({
        success: false,
        error: { message: "Shop slug is required." }
      });
      return;
    }

    const showroom = await getPublicShopBySlug(slug);
    if (!showroom) {
      res.status(404).json({
        success: false,
        error: { message: "Showroom not found." }
      });
      return;
    }

    res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
    res.status(200).json({
      success: true,
      data: showroom
    });
  } catch (err) {
    next(err);
  }
}

export async function getPublicShopItem(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const slug = String(req.params.slug ?? "").trim();
    const itemId = String(req.params.itemId ?? "").trim();

    if (!slug) {
      res.status(400).json({
        success: false,
        error: { message: "Shop slug is required." }
      });
      return;
    }

    assertValidUuid(itemId, "item ID");

    const detail = await getPublicShopItemById(slug, itemId);
    if (!detail) {
      res.status(404).json({
        success: false,
        error: { message: "Jewellery item not found." }
      });
      return;
    }

    res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
    res.status(200).json({
      success: true,
      data: detail
    });
  } catch (err) {
    next(err);
  }
}

export async function patchOwnerProfile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { user, shop } = req.ownerContext!;
    const updated = await updateOwnerProfile(user.id, shop.id, {
      ownerName: req.body?.ownerName,
      shopName: req.body?.shopName,
      whatsappNumber: req.body?.whatsappNumber,
      address: req.body?.address
    });
    res.status(200).json({
      success: true,
      data: updated
    });
  } catch (err) {
    next(err);
  }
}

export async function patchOwnerShopPhoto(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const shopId = req.ownerContext!.shop.id;
    const updatedShop = await updateShopPhoto(shopId, req.body?.photoUrl ?? null);
    if (req.authUser?.uid) {
      invalidateOwnerContextCache(req.authUser.uid);
    }
    res.status(200).json({
      success: true,
      data: updatedShop
    });
  } catch (err) {
    next(err);
  }
}
