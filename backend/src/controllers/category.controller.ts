import { NextFunction, Request, Response } from "express";
import {
  createCategory,
  deleteCategory,
  listCategoriesByShop,
  updateCategory
} from "../services/category.service";

export async function getOwnerCategories(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const shopId = req.ownerContext!.shop.id;
    const categories = await listCategoriesByShop(shopId);
    res.status(200).json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
}

export async function postOwnerCategory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id: shopId, slug: shopSlug } = req.ownerContext!.shop;
    const category = await createCategory(
      shopId,
      {
        name: req.body?.name,
        imageUrl: req.body?.imageUrl
      },
      shopSlug
    );
    res.status(201).json({ success: true, data: category });
  } catch (err) {
    next(err);
  }
}

export async function patchOwnerCategory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id: shopId, slug: shopSlug } = req.ownerContext!.shop;
    const categoryId = String(req.params.categoryId ?? "");
    const category = await updateCategory(
      shopId,
      categoryId,
      {
        name: req.body?.name,
        imageUrl: req.body?.imageUrl
      },
      shopSlug
    );
    res.status(200).json({ success: true, data: category });
  } catch (err) {
    next(err);
  }
}

export async function deleteOwnerCategory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id: shopId, slug: shopSlug } = req.ownerContext!.shop;
    const categoryId = String(req.params.categoryId ?? "");
    await deleteCategory(shopId, categoryId, shopSlug);
    res.status(200).json({ success: true, data: { id: categoryId } });
  } catch (err) {
    next(err);
  }
}
