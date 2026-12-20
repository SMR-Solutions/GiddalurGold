import { Request, Response } from "express";
import { getAdminOverview, setShopActiveStatus } from "../services/admin.service";
import { updateAdminRates } from "../services/rates.service";
import { createHttpError } from "../utils/errors";

export async function getOverview(_req: Request, res: Response): Promise<void> {
  const overview = await getAdminOverview();
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    success: true,
    data: overview
  });
}

export async function putRates(req: Request, res: Response): Promise<void> {
  const adminEmail = req.authUser?.email;
  if (!adminEmail) {
    throw createHttpError("Authentication required.", 401);
  }

  const { gold24kPerGram, silverPerGram } = (req.body ?? {}) as {
    gold24kPerGram?: unknown;
    silverPerGram?: unknown;
  };

  const rates = await updateAdminRates({
    gold24kPerGram,
    silverPerGram,
    adminEmail
  });

  res.status(200).json({
    success: true,
    data: rates
  });
}

export async function patchShopStatus(
  req: Request,
  res: Response
): Promise<void> {
  const shopId = req.params.shopId;
  if (typeof shopId !== "string" || !shopId.trim()) {
    throw createHttpError("Valid shop ID is required.", 400);
  }

  const { isActive } = (req.body ?? {}) as { isActive?: unknown };
  const shop = await setShopActiveStatus(shopId.trim(), isActive);

  res.status(200).json({
    success: true,
    data: shop
  });
}
