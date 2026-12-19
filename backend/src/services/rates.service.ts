export interface TodayRates {
  gold24kPerGram: number;
  gold22kPerGram: number;
  silverPerGram: number;
  currency: "INR";
  unit: "gm";
  source: "live" | "fallback";
  updatedAt: string;
}

const TROY_OUNCE_IN_GRAMS = 31.1034768;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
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
      expiresAt: now + CACHE_TTL_MS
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
