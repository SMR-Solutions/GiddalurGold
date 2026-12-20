import { PoolClient } from "pg";
import { env } from "../config/env";
import { getPool, query } from "../db/pool";
import { invalidateOwnerContextCache } from "../middleware/requireShopOwner";
import { createHttpError } from "../utils/errors";
import {
  getOrSetPublicCache,
  invalidatePublicCacheKey,
  invalidatePublicCachePrefix
} from "../utils/publicCache";
import { validateImageKitUrl } from "./imagekit.service";

export interface UserRecord {
  id: string;
  firebase_uid: string;
  email: string;
  full_name: string;
  role: "shop_owner" | "customer" | "admin";
  created_at: string;
  updated_at: string;
}

export interface ShopRecord {
  id: string;
  owner_id: string;
  shop_name: string;
  slug: string;
  address: string;
  whatsapp_number: string;
  photo_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RegisterShopInput {
  firebaseUid: string;
  email: string;
  ownerName: string;
  shopName: string;
  address: string;
  whatsappNumber: string;
}

export interface ShopWithOwnerResult {
  user: UserRecord;
  shop: ShopRecord;
  alreadyRegistered: boolean;
}

interface JoinedShopRow extends ShopRecord {
  user_id: string;
  firebase_uid: string;
  email: string;
  full_name: string;
  role: UserRecord["role"];
  user_created_at: string;
  user_updated_at: string;
}

const SHOP_BY_UID_SQL = `
  SELECT
    s.*,
    u.id AS user_id,
    u.firebase_uid,
    u.email,
    u.full_name,
    u.role,
    u.created_at AS user_created_at,
    u.updated_at AS user_updated_at
  FROM users u
  JOIN shops s ON s.owner_id = u.id
  WHERE u.firebase_uid = $1
`;

function mapJoinedShopRow(row: JoinedShopRow): {
  user: UserRecord;
  shop: ShopRecord;
} {
  return {
    user: {
      id: row.user_id,
      firebase_uid: row.firebase_uid,
      email: row.email,
      full_name: row.full_name,
      role: row.role,
      created_at: row.user_created_at,
      updated_at: row.user_updated_at
    },
    shop: {
      id: row.id,
      owner_id: row.owner_id,
      shop_name: row.shop_name,
      slug: row.slug,
      address: row.address,
      whatsapp_number: row.whatsapp_number,
      photo_url: row.photo_url ?? null,
      is_active: row.is_active,
      created_at: row.created_at,
      updated_at: row.updated_at
    }
  };
}

/**
 * Normalizes an Indian mobile number into 12-digit format (91 + 10 digits).
 */
export function normalizeIndianWhatsapp(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  if (!/^[6-9]\d{9}$/.test(digits)) {
    const err = new Error(
      "Please enter a valid 10-digit Indian WhatsApp mobile number."
    ) as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }

  return `91${digits}`;
}

function slugifyShopName(shopName: string): string {
  const base = shopName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return base || "jewellery-shop";
}

async function generateUniqueSlug(
  client: PoolClient,
  shopName: string,
  excludeShopId?: string
): Promise<string> {
  const baseSlug = slugifyShopName(shopName);
  let candidate = baseSlug;
  let suffix = 2;

  while (true) {
    const existing = excludeShopId
      ? await client.query<{ id: string }>(
          "SELECT id FROM shops WHERE slug = $1 AND id <> $2",
          [candidate, excludeShopId]
        )
      : await client.query<{ id: string }>(
          "SELECT id FROM shops WHERE slug = $1",
          [candidate]
        );
    if (!existing.rowCount || existing.rowCount === 0) {
      return candidate;
    }
    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
}

export async function registerShopOwner(
  input: RegisterShopInput
): Promise<ShopWithOwnerResult> {
  if (input.email.trim().toLowerCase() === env.adminEmail) {
    throw createHttpError("Admin account cannot register as a shop owner.", 403);
  }
  const normalizedWhatsapp = normalizeIndianWhatsapp(input.whatsappNumber);
  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingResult = await client.query<JoinedShopRow>(SHOP_BY_UID_SQL, [
      input.firebaseUid
    ]);

    if (existingResult.rowCount && existingResult.rowCount > 0) {
      await client.query("COMMIT");
      return {
        ...mapJoinedShopRow(existingResult.rows[0]),
        alreadyRegistered: true
      };
    }

    const userResult = await client.query<UserRecord>(
      `INSERT INTO users (firebase_uid, email, full_name, role)
       VALUES ($1, $2, $3, 'shop_owner')
       ON CONFLICT (firebase_uid) DO UPDATE
         SET email = EXCLUDED.email,
             full_name = EXCLUDED.full_name,
             role = 'shop_owner',
             updated_at = NOW()
       RETURNING *`,
      [input.firebaseUid, input.email, input.ownerName]
    );

    const user = userResult.rows[0];
    const slug = await generateUniqueSlug(client, input.shopName);

    const shopResult = await client.query<ShopRecord>(
      `INSERT INTO shops (owner_id, shop_name, slug, address, whatsapp_number)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [user.id, input.shopName, slug, input.address, normalizedWhatsapp]
    );

    await client.query("COMMIT");

    invalidateOwnerContextCache(input.firebaseUid);
    invalidatePublicCacheKey("public:shops");

    return {
      alreadyRegistered: false,
      user,
      shop: shopResult.rows[0]
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function getShopByFirebaseUid(
  firebaseUid: string
): Promise<{ user: UserRecord; shop: ShopRecord } | null> {
  const result = await query<JoinedShopRow>(SHOP_BY_UID_SQL, [firebaseUid]);

  if (!result.rowCount || result.rowCount === 0) {
    return null;
  }

  return mapJoinedShopRow(result.rows[0]);
}

export interface PublicShopShowroom {
  shop: {
    id: string;
    shop_name: string;
    slug: string;
    address: string;
    whatsapp_number: string;
    photo_url: string | null;
    updated_at: string;
  };
  categories: Array<{
    id: string;
    name: string;
    image_url: string | null;
    updated_at: string;
  }>;
  items: Array<{
    id: string;
    category_id: string;
    category_name: string;
    title: string;
    description: string | null;
    images: string[];
    created_at: string;
    updated_at: string;
  }>;
}

export interface UpdateOwnerProfileInput {
  ownerName?: unknown;
  shopName?: unknown;
  whatsappNumber?: unknown;
  address?: unknown;
}

export async function updateOwnerProfile(
  userId: string,
  shopId: string,
  input: UpdateOwnerProfileInput
): Promise<{ user: UserRecord; shop: ShopRecord }> {
  let nextOwnerName: string | null = null;
  let nextShopName: string | null = null;
  let nextWhatsapp: string | null = null;
  let nextAddress: string | null = null;

  if (input.ownerName !== undefined) {
    if (typeof input.ownerName !== "string" || input.ownerName.trim().length < 2) {
      throw createHttpError("Owner Name must be at least 2 characters.", 400);
    }
    nextOwnerName = input.ownerName.trim();
  }

  if (input.shopName !== undefined) {
    if (typeof input.shopName !== "string" || input.shopName.trim().length < 2) {
      throw createHttpError("Shop Name must be at least 2 characters.", 400);
    }
    nextShopName = input.shopName.trim();
  }

  if (input.whatsappNumber !== undefined) {
    if (typeof input.whatsappNumber !== "string") {
      throw createHttpError("Please enter a valid 10-digit WhatsApp number.", 400);
    }
    nextWhatsapp = normalizeIndianWhatsapp(input.whatsappNumber);
  }

  if (input.address !== undefined) {
    if (typeof input.address !== "string" || input.address.trim().length < 5) {
      throw createHttpError("Shop Address must be at least 5 characters.", 400);
    }
    nextAddress = input.address.trim();
  }

  if (
    nextOwnerName === null &&
    nextShopName === null &&
    nextWhatsapp === null &&
    nextAddress === null
  ) {
    throw createHttpError("No profile fields provided to update.", 400);
  }

  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const currentShopRes = await client.query<ShopRecord>(
      "SELECT * FROM shops WHERE id = $1 FOR UPDATE",
      [shopId]
    );
    if (!currentShopRes.rowCount || currentShopRes.rowCount === 0) {
      throw createHttpError("Shop not found.", 404);
    }
    const currentShop = currentShopRes.rows[0];

    let nextSlug: string | null = null;
    if (nextShopName !== null) {
      const baseSlug = slugifyShopName(nextShopName);
      const escapedBase = baseSlug.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const slugMatchesName =
        currentShop.slug === baseSlug ||
        new RegExp(`^${escapedBase}-\\d+$`).test(currentShop.slug);

      if (!slugMatchesName || nextShopName !== currentShop.shop_name) {
        nextSlug = await generateUniqueSlug(client, nextShopName, shopId);
      }
    }

    let updatedUser: UserRecord;
    if (nextOwnerName !== null) {
      const userRes = await client.query<UserRecord>(
        `UPDATE users
         SET full_name = $2, updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [userId, nextOwnerName]
      );
      updatedUser = userRes.rows[0];
    } else {
      const userRes = await client.query<UserRecord>(
        "SELECT * FROM users WHERE id = $1",
        [userId]
      );
      updatedUser = userRes.rows[0];
    }

    const shopRes = await client.query<ShopRecord>(
      `UPDATE shops
       SET shop_name = COALESCE($2, shop_name),
           slug = COALESCE($3, slug),
           whatsapp_number = COALESCE($4, whatsapp_number),
           address = COALESCE($5, address),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [shopId, nextShopName, nextSlug, nextWhatsapp, nextAddress]
    );

    await client.query("COMMIT");

    const updatedShop = shopRes.rows[0];
    invalidateOwnerContextCache(updatedUser.firebase_uid);
    invalidatePublicShopCachesBySlug(currentShop.slug);
    if (updatedShop.slug !== currentShop.slug) {
      invalidatePublicShopCachesBySlug(updatedShop.slug);
    }

    return {
      user: updatedUser,
      shop: updatedShop
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function updateShopPhoto(
  shopId: string,
  rawPhotoUrl: unknown
): Promise<ShopRecord> {
  const normalizedUrl =
    rawPhotoUrl !== null && rawPhotoUrl !== undefined && rawPhotoUrl !== ""
      ? validateImageKitUrl(rawPhotoUrl, "Shop photo URL")
      : null;

  const result = await query<ShopRecord>(
    `UPDATE shops
     SET photo_url = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [shopId, normalizedUrl]
  );

  if (!result.rowCount || result.rowCount === 0) {
    throw createHttpError("Shop not found.", 404);
  }

  const updatedShop = result.rows[0];
  invalidatePublicShopCachesBySlug(updatedShop.slug);
  return updatedShop;
}

export function invalidatePublicShopCachesBySlug(slug: string): void {
  const normalized = slug.toLowerCase().trim();
  invalidatePublicCacheKey("public:shops");
  invalidatePublicCacheKey(`public:shop:${normalized}`);
  invalidatePublicCachePrefix(`public:item:${normalized}:`);
}

export async function invalidatePublicShopCachesByShopId(
  shopId: string
): Promise<void> {
  const res = await query<{ slug: string }>(
    "SELECT slug FROM shops WHERE id = $1",
    [shopId]
  );
  if (res.rowCount && res.rowCount > 0) {
    invalidatePublicShopCachesBySlug(res.rows[0].slug);
  } else {
    invalidatePublicCacheKey("public:shops");
  }
}

export interface PublicShopListItem {
  id: string;
  shop_name: string;
  slug: string;
  photo_url: string | null;
  updated_at: string;
}

export async function listPublicShops(): Promise<PublicShopListItem[]> {
  return getOrSetPublicCache("public:shops", async () => {
    const result = await query<PublicShopListItem>(
      `SELECT id, shop_name, slug, photo_url, updated_at
       FROM shops
       WHERE is_active = TRUE
       ORDER BY created_at DESC`
    );
    return result.rows;
  });
}

export interface PublicShopItemDetail {
  shop: {
    id: string;
    shop_name: string;
    slug: string;
    address: string;
    whatsapp_number: string;
    photo_url: string | null;
    updated_at: string;
  };
  item: {
    id: string;
    category_id: string;
    category_name: string;
    title: string;
    description: string | null;
    images: string[];
    created_at: string;
    updated_at: string;
  };
  relatedItems: Array<{
    id: string;
    category_id: string;
    category_name: string;
    title: string;
    description: string | null;
    images: string[];
    created_at: string;
    updated_at: string;
  }>;
}

export async function getPublicShopItemById(
  slug: string,
  itemId: string
): Promise<PublicShopItemDetail | null> {
  const normalizedSlug = slug.toLowerCase().trim();
  return getOrSetPublicCache(
    `public:item:${normalizedSlug}:${itemId}`,
    async () => {
      const shopResult = await query<{
        id: string;
        shop_name: string;
        slug: string;
        address: string;
        whatsapp_number: string;
        photo_url: string | null;
        updated_at: string;
      }>(
        `SELECT id, shop_name, slug, address, whatsapp_number, photo_url, updated_at
         FROM shops
         WHERE slug = $1 AND is_active = TRUE`,
        [normalizedSlug]
      );

      if (!shopResult.rowCount || shopResult.rowCount === 0) {
        return null;
      }

      const shop = shopResult.rows[0];

      const itemResult = await query<PublicShopItemDetail["item"]>(
        `SELECT
           i.id,
           i.category_id,
           c.name AS category_name,
           i.title,
           i.description,
           i.images,
           i.created_at,
           i.updated_at
         FROM items i
         JOIN categories c ON c.id = i.category_id
         WHERE i.id = $1 AND i.shop_id = $2`,
        [itemId, shop.id]
      );

      if (!itemResult.rowCount || itemResult.rowCount === 0) {
        return null;
      }

      const currentItem = itemResult.rows[0];
      const relatedResult = await query<
        PublicShopItemDetail["relatedItems"][number]
      >(
        `SELECT
           i.id,
           i.category_id,
           c.name AS category_name,
           i.title,
           i.description,
           i.images,
           i.created_at,
           i.updated_at
         FROM items i
         JOIN categories c ON c.id = i.category_id
         WHERE i.shop_id = $1 AND i.category_id = $2 AND i.id <> $3
         ORDER BY i.created_at DESC`,
        [shop.id, currentItem.category_id, currentItem.id]
      );

      return {
        shop,
        item: currentItem,
        relatedItems: relatedResult.rows
      };
    }
  );
}

export async function getPublicShopBySlug(
  slug: string
): Promise<PublicShopShowroom | null> {
  const normalizedSlug = slug.toLowerCase().trim();
  return getOrSetPublicCache(`public:shop:${normalizedSlug}`, async () => {
    const shopResult = await query<{
      id: string;
      shop_name: string;
      slug: string;
      address: string;
      whatsapp_number: string;
      photo_url: string | null;
      updated_at: string;
    }>(
      `SELECT id, shop_name, slug, address, whatsapp_number, photo_url, updated_at
       FROM shops
       WHERE slug = $1 AND is_active = TRUE`,
      [normalizedSlug]
    );

    if (!shopResult.rowCount || shopResult.rowCount === 0) {
      return null;
    }

    const shop = shopResult.rows[0];

    const categoriesResult = await query<{
      id: string;
      name: string;
      image_url: string | null;
      updated_at: string;
    }>(
      `SELECT id, name, image_url, updated_at
       FROM categories
       WHERE shop_id = $1
       ORDER BY created_at DESC`,
      [shop.id]
    );

    const itemsResult = await query<{
      id: string;
      category_id: string;
      category_name: string;
      title: string;
      description: string | null;
      images: string[];
      created_at: string;
      updated_at: string;
    }>(
      `SELECT
         i.id,
         i.category_id,
         c.name AS category_name,
         i.title,
         i.description,
         i.images,
         i.created_at,
         i.updated_at
       FROM items i
       JOIN categories c ON c.id = i.category_id
       WHERE i.shop_id = $1
       ORDER BY i.created_at DESC`,
      [shop.id]
    );

    return {
      shop,
      categories: categoriesResult.rows,
      items: itemsResult.rows
    };
  });
}
