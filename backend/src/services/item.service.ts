import { query } from "../db/pool";
import { assertValidUuid, createHttpError } from "../utils/errors";
import { validateImageKitUrl } from "./imagekit.service";
import {
  invalidatePublicShopCachesByShopId,
  invalidatePublicShopCachesBySlug
} from "./shop.service";

export interface ItemRecord {
  id: string;
  shop_id: string;
  category_id: string;
  category_name: string;
  title: string;
  description: string | null;
  images: string[];
  created_at: string;
  updated_at: string;
}

export interface CreateOrUpdateItemInput {
  categoryId: unknown;
  title: unknown;
  description?: unknown;
  images?: unknown;
}

function normalizeTitle(raw: unknown): string {
  if (typeof raw !== "string" || raw.trim().length < 2) {
    throw createHttpError("Item title must be at least 2 characters.", 400);
  }
  const trimmed = raw.trim();
  if (trimmed.length > 120) {
    throw createHttpError("Item title must be 120 characters or fewer.", 400);
  }
  return trimmed;
}

function normalizeImages(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    throw createHttpError("Please upload 1 to 3 item images.", 400);
  }

  const urls = raw
    .map((entry) => validateImageKitUrl(entry, "Item image"))
    .filter(Boolean);

  if (urls.length < 1 || urls.length > 3) {
    throw createHttpError("Please upload between 1 and 3 item images.", 400);
  }

  return urls;
}

function normalizeCategoryId(raw: unknown): string {
  if (typeof raw !== "string") {
    throw createHttpError("Category is required.", 400);
  }
  return assertValidUuid(raw, "category ID");
}

const ITEM_SELECT_SQL = `
  SELECT
    i.id,
    i.shop_id,
    i.category_id,
    c.name AS category_name,
    i.title,
    i.description,
    i.images,
    i.created_at,
    i.updated_at
  FROM items i
  JOIN categories c ON c.id = i.category_id
`;

export async function listItemsByShop(
  shopId: string,
  categoryId?: string
): Promise<ItemRecord[]> {
  const params: unknown[] = [shopId];
  let whereClause = "i.shop_id = $1";

  if (categoryId && categoryId !== "all") {
    assertValidUuid(categoryId, "category ID");
    params.push(categoryId);
    whereClause += ` AND i.category_id = $${params.length}`;
  }

  const result = await query<ItemRecord>(
    `${ITEM_SELECT_SQL} WHERE ${whereClause} ORDER BY i.created_at DESC`,
    params
  );

  return result.rows;
}

/**
 * Verifies category ownership, inserts the item, and returns the joined record
 * in a single PostgreSQL roundtrip.
 */
export async function createItem(
  shopId: string,
  input: CreateOrUpdateItemInput,
  shopSlug?: string
): Promise<ItemRecord> {
  const categoryId = normalizeCategoryId(input.categoryId);
  const title = normalizeTitle(input.title);
  const description =
    typeof input.description === "string" && input.description.trim()
      ? input.description.trim()
      : null;
  const images = normalizeImages(input.images);

  const result = await query<ItemRecord>(
    `WITH cat AS (
       SELECT id, name
       FROM categories
       WHERE id = $2 AND shop_id = $1
     ),
     ins AS (
       INSERT INTO items (shop_id, category_id, title, description, images)
       SELECT $1, cat.id, $3, $4, $5::jsonb
       FROM cat
       RETURNING id, shop_id, category_id, title, description, images, created_at, updated_at
     )
     SELECT
       ins.id,
       ins.shop_id,
       ins.category_id,
       cat.name AS category_name,
       ins.title,
       ins.description,
       ins.images,
       ins.created_at,
       ins.updated_at
     FROM ins
     JOIN cat ON cat.id = ins.category_id`,
    [shopId, categoryId, title, description, JSON.stringify(images)]
  );

  if (!result.rowCount || result.rowCount === 0) {
    throw createHttpError(
      "Selected category does not exist in your shop.",
      400
    );
  }

  if (shopSlug) {
    invalidatePublicShopCachesBySlug(shopSlug);
  } else {
    await invalidatePublicShopCachesByShopId(shopId);
  }

  return result.rows[0];
}

/**
 * Verifies category & item ownership, updates the item, and returns the joined
 * record in a single PostgreSQL roundtrip.
 */
export async function updateItem(
  shopId: string,
  itemId: string,
  input: CreateOrUpdateItemInput,
  shopSlug?: string
): Promise<ItemRecord> {
  assertValidUuid(itemId, "item ID");
  const categoryId = normalizeCategoryId(input.categoryId);
  const title = normalizeTitle(input.title);
  const description =
    typeof input.description === "string" && input.description.trim()
      ? input.description.trim()
      : null;
  const images = normalizeImages(input.images);

  const result = await query<ItemRecord>(
    `WITH cat AS (
       SELECT id, name
       FROM categories
       WHERE id = $3 AND shop_id = $2
     ),
     upd AS (
       UPDATE items
       SET category_id = cat.id,
           title = $4,
           description = $5,
           images = $6::jsonb,
           updated_at = NOW()
       FROM cat
       WHERE items.id = $1 AND items.shop_id = $2
       RETURNING items.id, items.shop_id, items.category_id, items.title, items.description, items.images, items.created_at, items.updated_at
     )
     SELECT
       upd.id,
       upd.shop_id,
       upd.category_id,
       cat.name AS category_name,
       upd.title,
       upd.description,
       upd.images,
       upd.created_at,
       upd.updated_at
     FROM upd
     JOIN cat ON cat.id = upd.category_id`,
    [itemId, shopId, categoryId, title, description, JSON.stringify(images)]
  );

  if (!result.rowCount || result.rowCount === 0) {
    const catExists = await query<{ id: string }>(
      "SELECT id FROM categories WHERE id = $1 AND shop_id = $2",
      [categoryId, shopId]
    );
    if (!catExists.rowCount || catExists.rowCount === 0) {
      throw createHttpError(
        "Selected category does not exist in your shop.",
        400
      );
    }
    throw createHttpError("Item not found.", 404);
  }

  if (shopSlug) {
    invalidatePublicShopCachesBySlug(shopSlug);
  } else {
    await invalidatePublicShopCachesByShopId(shopId);
  }

  return result.rows[0];
}

export async function deleteItem(
  shopId: string,
  itemId: string,
  shopSlug?: string
): Promise<void> {
  assertValidUuid(itemId, "item ID");

  const deleted = await query<{ id: string }>(
    "DELETE FROM items WHERE id = $1 AND shop_id = $2 RETURNING id",
    [itemId, shopId]
  );

  if (!deleted.rowCount || deleted.rowCount === 0) {
    throw createHttpError("Item not found.", 404);
  }

  if (shopSlug) {
    invalidatePublicShopCachesBySlug(shopSlug);
  } else {
    await invalidatePublicShopCachesByShopId(shopId);
  }
}
