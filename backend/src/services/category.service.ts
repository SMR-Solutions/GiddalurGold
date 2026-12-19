import { query } from "../db/pool";
import {
  assertValidUuid,
  createHttpError,
  isPgErrorWithCode
} from "../utils/errors";
import { validateImageKitUrl } from "./imagekit.service";
import {
  invalidatePublicShopCachesByShopId,
  invalidatePublicShopCachesBySlug
} from "./shop.service";

export interface CategoryRecord {
  id: string;
  shop_id: string;
  name: string;
  image_url: string | null;
  item_count: number;
  created_at: string;
  updated_at: string;
}

export interface CategoryInput {
  name: unknown;
  imageUrl?: unknown;
}

function normalizeCategoryName(raw: unknown): string {
  if (typeof raw !== "string") {
    throw createHttpError("Category name is required.", 400);
  }
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (trimmed.length < 2 || trimmed.length > 60) {
    throw createHttpError(
      "Category name must be between 2 and 60 characters.",
      400
    );
  }
  return trimmed;
}

export async function listCategoriesByShop(
  shopId: string
): Promise<CategoryRecord[]> {
  const result = await query<CategoryRecord>(
    `SELECT
       c.id,
       c.shop_id,
       c.name,
       c.image_url,
       COUNT(i.id)::int AS item_count,
       c.created_at,
       c.updated_at
     FROM categories c
     LEFT JOIN items i ON i.category_id = c.id AND i.shop_id = c.shop_id
     WHERE c.shop_id = $1
     GROUP BY c.id
     ORDER BY c.created_at DESC`,
    [shopId]
  );

  return result.rows;
}

export async function createCategory(
  shopId: string,
  input: CategoryInput,
  shopSlug?: string
): Promise<CategoryRecord> {
  const name = normalizeCategoryName(input.name);
  const imageUrl = validateImageKitUrl(input.imageUrl, "Category image");

  try {
    const result = await query<Omit<CategoryRecord, "item_count">>(
      `INSERT INTO categories (shop_id, name, image_url)
       VALUES ($1, $2, $3)
       RETURNING id, shop_id, name, image_url, created_at, updated_at`,
      [shopId, name, imageUrl]
    );
    if (shopSlug) {
      invalidatePublicShopCachesBySlug(shopSlug);
    } else {
      await invalidatePublicShopCachesByShopId(shopId);
    }
    return { ...result.rows[0], item_count: 0 };
  } catch (err) {
    if (isPgErrorWithCode(err, "23505")) {
      throw createHttpError(
        "A category with this name already exists in your shop.",
        409
      );
    }
    throw err;
  }
}

export async function updateCategory(
  shopId: string,
  categoryId: string,
  input: CategoryInput,
  shopSlug?: string
): Promise<CategoryRecord> {
  assertValidUuid(categoryId, "category ID");
  const name = normalizeCategoryName(input.name);
  const hasNewImage =
    input.imageUrl !== undefined &&
    input.imageUrl !== null &&
    input.imageUrl !== "";
  const imageUrl = hasNewImage
    ? validateImageKitUrl(input.imageUrl, "Category image")
    : null;

  try {
    const result = await query<CategoryRecord>(
      `UPDATE categories c
       SET name = $3,
           image_url = COALESCE($4, c.image_url),
           updated_at = NOW()
       WHERE c.id = $1 AND c.shop_id = $2
       RETURNING
         c.id,
         c.shop_id,
         c.name,
         c.image_url,
         (SELECT COUNT(*)::int FROM items i WHERE i.category_id = c.id AND i.shop_id = c.shop_id) AS item_count,
         c.created_at,
         c.updated_at`,
      [categoryId, shopId, name, imageUrl]
    );

    if (!result.rowCount || result.rowCount === 0) {
      throw createHttpError("Category not found.", 404);
    }

    if (shopSlug) {
      invalidatePublicShopCachesBySlug(shopSlug);
    } else {
      await invalidatePublicShopCachesByShopId(shopId);
    }
    return result.rows[0];
  } catch (err) {
    if (isPgErrorWithCode(err, "23505")) {
      throw createHttpError(
        "A category with this name already exists in your shop.",
        409
      );
    }
    throw err;
  }
}

export async function deleteCategory(
  shopId: string,
  categoryId: string,
  shopSlug?: string
): Promise<void> {
  assertValidUuid(categoryId, "category ID");

  const existing = await query<{ id: string; item_count: number }>(
    `SELECT
       c.id,
       COUNT(i.id)::int AS item_count
     FROM categories c
     LEFT JOIN items i ON i.category_id = c.id AND i.shop_id = c.shop_id
     WHERE c.id = $1 AND c.shop_id = $2
     GROUP BY c.id`,
    [categoryId, shopId]
  );

  if (!existing.rowCount || existing.rowCount === 0) {
    throw createHttpError("Category not found.", 404);
  }

  const itemCount = existing.rows[0].item_count;
  if (itemCount > 0) {
    throw createHttpError(
      `Cannot delete this category because it contains ${itemCount} item${
        itemCount === 1 ? "" : "s"
      }. Move or delete those items first.`,
      409
    );
  }

  await query("DELETE FROM categories WHERE id = $1 AND shop_id = $2", [
    categoryId,
    shopId
  ]);
  if (shopSlug) {
    invalidatePublicShopCachesBySlug(shopSlug);
  } else {
    await invalidatePublicShopCachesByShopId(shopId);
  }
}
