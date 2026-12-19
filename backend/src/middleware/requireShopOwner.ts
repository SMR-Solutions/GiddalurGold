import { NextFunction, Request, Response } from "express";
import { getShopByFirebaseUid, type ShopRecord, type UserRecord } from "../services/shop.service";

interface OwnerCacheEntry {
  context: { user: UserRecord; shop: ShopRecord };
  expiresAt: number;
}

// Strictly keyed by authenticated Firebase UID; never shared across accounts.
const ownerContextCache = new Map<string, OwnerCacheEntry>();
const OWNER_CACHE_TTL_MS = 60_000;

export function invalidateOwnerContextCache(firebaseUid: string): void {
  ownerContextCache.delete(firebaseUid);
}

export async function requireShopOwner(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authUser = req.authUser;
  if (!authUser) {
    res.status(401).json({
      success: false,
      error: { message: "Authentication required." }
    });
    return;
  }

  try {
    const cached = ownerContextCache.get(authUser.uid);
    if (cached && Date.now() < cached.expiresAt) {
      req.ownerContext = cached.context;
      next();
      return;
    }

    const context = await getShopByFirebaseUid(authUser.uid);
    if (!context || context.user.role !== "shop_owner") {
      res.status(403).json({
        success: false,
        error: { message: "Shop owner account is required." }
      });
      return;
    }

    ownerContextCache.set(authUser.uid, {
      context,
      expiresAt: Date.now() + OWNER_CACHE_TTL_MS
    });
    req.ownerContext = context;
    next();
  } catch (err) {
    next(err);
  }
}
