import { NextFunction, Request, Response } from "express";
import {
  createItem,
  deleteItem,
  listItemsByShop,
  updateItem
} from "../services/item.service";

export async function getOwnerItems(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const shopId = req.ownerContext!.shop.id;
    const categoryId =
      typeof req.query.categoryId === "string" ? req.query.categoryId : undefined;
    const items = await listItemsByShop(shopId, categoryId);
    res.status(200).json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

export async function postOwnerItem(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id: shopId, slug: shopSlug } = req.ownerContext!.shop;
    const item = await createItem(
      shopId,
      {
        categoryId: req.body?.categoryId,
        title: req.body?.title,
        description: req.body?.description,
        images: req.body?.images
      },
      shopSlug
    );
    res.status(201).json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
}

export async function patchOwnerItem(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id: shopId, slug: shopSlug } = req.ownerContext!.shop;
    const itemId = String(req.params.itemId ?? "");
    const item = await updateItem(
      shopId,
      itemId,
      {
        categoryId: req.body?.categoryId,
        title: req.body?.title,
        description: req.body?.description,
        images: req.body?.images
      },
      shopSlug
    );
    res.status(200).json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
}

export async function deleteOwnerItem(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id: shopId, slug: shopSlug } = req.ownerContext!.shop;
    const itemId = String(req.params.itemId ?? "");
    await deleteItem(shopId, itemId, shopSlug);
    res.status(200).json({ success: true, data: { id: itemId } });
  } catch (err) {
    next(err);
  }
}
