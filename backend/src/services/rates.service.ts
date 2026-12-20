import { query } from "../db/pool";
import { createHttpError } from "../utils/errors";

export interface TodayRates {
  gold24kPerGram: number;
  gold22kPerGram: number;
  silverPerGram: number;
  currency: "INR";
  unit: "gm";
  source: "live" | "fallback" | "admin";
  updatedAt: string;
}

interface MetalRateRow {
  gold_24k_per_gram: string;
  silver_per_gram: string;
  updated_at: string;
}

const TROY_OUNCE_IN_GRAMS = 31.1034768;
const LIVE_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes for external spot fetch
const DB_CACHE_TTL_MS = 30 * 1000; // 30 seconds for admin-managed DB rates
const UPSTREAM_TIMEOUT_MS = 8000;

const FALLBACK_RATES: Omit<TodayRates, "updatedAt"> = {
  gold24kPerGram: 7860,
  gold22kPerGram: 7205,
  silverPerGram: 98.5,
  currency: "INR",
  unit: "gm",
  source: "fallback"
};

let cachedRates: { data: TodayRates; expiresAt: number } | null = null;
let lastLiveRates: TodayRates | null = null;

interface GoldApiResponse {
  price?: number;
  updatedAt?: string;
}

interface FxApiResponse {
  rates?: {
    INR?: number;
  };
}

function buildAdminTodayRates(row: MetalRateRow): TodayRates {
  const gold24kPerGram = Number(row.gold_24k_per_gram);
  const silverPerGram = Number(row.silver_per_gram);
  const gold22kPerGram = Math.round(gold24kPerGram * (22 / 24));

  return {
    gold24kPerGram,
    gold22kPerGram,
    silverPerGram,
    currency: "INR",
    unit: "gm",
    source: "admin",
    updatedAt: new Date(row.updated_at).toISOString()
  };
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    headers: { Accept: "application/json" }
  });

  if (!response.ok) {
    throw new Error(`Upstream request failed (${response.status}): ${url}`);
  }

  return (await response.json()) as T;
}

export async function getTodayRates(): Promise<TodayRates> {
  const now = Date.now();
  if (cachedRates && now < cachedRates.expiresAt) {
    return cachedRates.data;
  }

  try {
    const dbRes = await query<MetalRateRow>(
      `SELECT gold_24k_per_gram, silver_per_gram, updated_at
       FROM metal_rates
       WHERE id = 1`
    );

    if (dbRes.rowCount && dbRes.rowCount > 0) {
      const adminRates = buildAdminTodayRates(dbRes.rows[0]);
      cachedRates = {
        data: adminRates,
        expiresAt: now + DB_CACHE_TTL_MS
      };
      return adminRates;
    }
  } catch (dbErr) {
    console.warn(
      "Could not read metal_rates table, falling back to live/default rates:",
      dbErr instanceof Error ? dbErr.message : dbErr
    );
  }

  try {
    const [xau, xag, fx] = await Promise.all([
      fetchJson<GoldApiResponse>("https://api.gold-api.com/price/XAU"),
      fetchJson<GoldApiResponse>("https://api.gold-api.com/price/XAG"),
      fetchJson<FxApiResponse>("https://open.er-api.com/v6/latest/USD")
    ]);

    const xauUsd = xau.price;
    const xagUsd = xag.price;
    const usdInr = fx.rates?.INR;

    if (
      typeof xauUsd !== "number" ||
      typeof xagUsd !== "number" ||
      typeof usdInr !== "number" ||
      xauUsd <= 0 ||
      xagUsd <= 0 ||
      usdInr <= 0
    ) {
      throw new Error("Invalid numeric values returned from upstream rate APIs");
    }

    const gold24kPerGram = Math.round((xauUsd * usdInr) / TROY_OUNCE_IN_GRAMS);
    const gold22kPerGram = Math.round(gold24kPerGram * (22 / 24));
    const silverPerGram = Number(
      ((xagUsd * usdInr) / TROY_OUNCE_IN_GRAMS).toFixed(2)
    );

    const liveRates: TodayRates = {
      gold24kPerGram,
      gold22kPerGram,
      silverPerGram,
      currency: "INR",
      unit: "gm",
      source: "live",
      updatedAt: xau.updatedAt ?? new Date().toISOString()
    };

    cachedRates = {
      data: liveRates,
      expiresAt: now + LIVE_CACHE_TTL_MS
    };
    lastLiveRates = liveRates;

    return liveRates;
  } catch (err) {
    console.warn(
      "Falling back to cached/default rates:",
      err instanceof Error ? err.message : err
    );

    if (lastLiveRates) {
      return lastLiveRates;
    }

    return {
      ...FALLBACK_RATES,
      updatedAt: new Date().toISOString()
    };
  }
}

export async function updateAdminRates(input: {
  gold24kPerGram: unknown;
  silverPerGram: unknown;
  adminEmail: string;
}): Promise<TodayRates> {
  const gold = Number(input.gold24kPerGram);
  const silver = Number(input.silverPerGram);

  if (!Number.isFinite(gold) || gold <= 0 || gold > 10_000_000) {
    throw createHttpError("Gold Rate must be a valid positive number.", 400);
  }
  if (!Number.isFinite(silver) || silver <= 0 || silver > 1_000_000) {
    throw createHttpError("Silver Rate must be a valid positive number.", 400);
  }

  const normalizedGold = Number(gold.toFixed(2));
  const normalizedSilver = Number(silver.toFixed(2));

  const res = await query<MetalRateRow>(
    `INSERT INTO metal_rates (id, gold_24k_per_gram, silver_per_gram, updated_by_email, updated_at)
     VALUES (1, $1, $2, $3, NOW())
     ON CONFLICT (id) DO UPDATE
       SET gold_24k_per_gram = EXCLUDED.gold_24k_per_gram,
           silver_per_gram = EXCLUDED.silver_per_gram,
           updated_by_email = EXCLUDED.updated_by_email,
           updated_at = NOW()
     RETURNING gold_24k_per_gram, silver_per_gram, updated_at`,
    [normalizedGold, normalizedSilver, input.adminEmail]
  );

  const saved = buildAdminTodayRates(res.rows[0]);
  cachedRates = {
    data: saved,
    expiresAt: Date.now() + DB_CACHE_TTL_MS
  };

  return saved;
}
