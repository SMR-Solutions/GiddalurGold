import { query } from "../db/pool";
import { invalidateOwnerContextCache } from "../middleware/requireShopOwner";
import { createHttpError } from "../utils/errors";
import { getTodayRates, type TodayRates } from "./rates.service";
import { invalidatePublicShopCachesBySlug } from "./shop.service";

export interface AdminShopSummary {
  id: string;
  shop_name: string;
  slug: string;
  address: string;
  whatsapp_number: string;
  photo_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  owner_id: string;
  owner_name: string;
  owner_email: string;
  category_count: number;
  item_count: number;
}

export interface AdminOverviewData {
  rates: TodayRates;
  shops: AdminShopSummary[];
}

export async function getAdminOverview(): Promise<AdminOverviewData> {
  const [rates, shopsRes] = await Promise.all([
    getTodayRates(),
    query<AdminShopSummary>(
      `SELECT
         s.id,
         s.shop_name,
         s.slug,
         s.address,
         s.whatsapp_number,
         s.photo_url,
         s.is_active,
         s.created_at,
         s.updated_at,
         u.id AS owner_id,
         u.full_name AS owner_name,
         u.email AS owner_email,
         (SELECT COUNT(*)::int FROM categories c WHERE c.shop_id = s.id) AS category_count,
         (SELECT COUNT(*)::int FROM items i WHERE i.shop_id = s.id) AS item_count
       FROM shops s
       JOIN users u ON u.id = s.owner_id
       ORDER BY s.created_at DESC`
    )
  ]);

  return {
    rates,
    shops: shopsRes.rows
  };
}

export async function setShopActiveStatus(
  shopId: string,
  isActive: unknown
): Promise<AdminShopSummary> {
  if (typeof isActive !== "boolean") {
    throw createHttpError("isActive must be a boolean.", 400);
  }

  const res = await query<{
    id: string;
    slug: string;
    firebase_uid: string;
  }>(
    `UPDATE shops s
     SET is_active = $2,
         updated_at = NOW()
     FROM users u
     WHERE s.id = $1 AND u.id = s.owner_id
     RETURNING s.id, s.slug, u.firebase_uid`,
    [shopId, isActive]
  );

  if (!res.rowCount || res.rowCount === 0) {
    throw createHttpError("Shop not found.", 404);
  }

  const updatedRow = res.rows[0];
  invalidateOwnerContextCache(updatedRow.firebase_uid);
  invalidatePublicShopCachesBySlug(updatedRow.slug);

  const detailRes = await query<AdminShopSummary>(
    `SELECT
       s.id,
       s.shop_name,
       s.slug,
       s.address,
       s.whatsapp_number,
       s.photo_url,
       s.is_active,
       s.created_at,
       s.updated_at,
       u.id AS owner_id,
       u.full_name AS owner_name,
       u.email AS owner_email,
       (SELECT COUNT(*)::int FROM categories c WHERE c.shop_id = s.id) AS category_count,
       (SELECT COUNT(*)::int FROM items i WHERE i.shop_id = s.id) AS item_count
     FROM shops s
     JOIN users u ON u.id = s.owner_id
     WHERE s.id = $1`,
    [shopId]
  );

  return detailRes.rows[0];
}
