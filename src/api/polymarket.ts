import { fetchWithAuth, interceptorFetch } from "./auth";
import { API_BASE_URL } from "./constants";

const normalizeBaseUrl = (baseUrl: string) => baseUrl.replace(/\/+$/, "");

const API_V1_BASE_URL = (() => {
  const base = normalizeBaseUrl(API_BASE_URL);
  return base.endsWith("/v1") ? base : `${base}/v1`;
})();

export type AlertOperator = "lt" | "lte" | "gt" | "gte";

export type AlertMarketFields = {
  market_url?: string;
  market_id?: string;
  outcome_id?: string;
  outcome_name?: string;
  target_price?: number;
};

export type SumAlertLeg = {
  market_url: string;
  outcome_id: string;
  outcome_name: string;
};

export type CreateSumAlertPayload = {
  alert_type: "sum";
  operator: AlertOperator;
  threshold: number;
  direction: "buy" | "sell";
  legs: SumAlertLeg[];
  notify_telegram: boolean;
  telegram_chat_id?: string;
  repeat: boolean;
} & AlertMarketFields;

export type CreateSingleAlertPayload = {
  market_url: string;
  market_id?: string;
  outcome_id: string;
  outcome_name: string;
  direction: "buy" | "sell";
  operator: AlertOperator;
  target_price: number;
  notify_telegram: boolean;
  threshold: number;
  telegram_chat_id?: string;
  repeat: boolean;
};

export type CreateAlertPayload =
  | CreateSingleAlertPayload
  | CreateSumAlertPayload;

export type UpdateSumAlertPayload = CreateSumAlertPayload & {
  // Keep the shape open for backend compatibility.
};

export type UpdateSingleAlertPayload = CreateSingleAlertPayload & {
  alert_type?: "single";
};

export type UpdateAlertPayload =
  | UpdateSingleAlertPayload
  | UpdateSumAlertPayload;

export const getPolymarketDataBySlug = async (
  type: "events" | "markets",
  slug: string,
) => {
  const response = await fetchWithAuth(
    `${API_V1_BASE_URL}/users/polymarket-data/${type}/${slug}`,
  );
  if (!response.ok) {
    throw new Error("Failed to fetch Polymarket data");
  }
  const res = await response.json();

  return res.data[0];
};

export const getPolymarketForPriceAlerts = async (url: string) => {
  const response = await fetchWithAuth(`${API_V1_BASE_URL}/profile/price-alert`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (!response.ok) throw new Error("Failed to fetch Polymarket data");
  return response.json();
};

export const createAlert = async (payload: CreateAlertPayload) => {
  const response = await fetchWithAuth(`${API_V1_BASE_URL}/alerts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error("Failed to create alert");
  return response.json();
};

export const fetchAlerts = async () => {
  const response = await fetchWithAuth(`${API_V1_BASE_URL}/alerts`);
  if (!response.ok) throw new Error("Failed to fetch alerts");
  return response.json();
};

export const deleteAlert = async (alertId: string | number) => {
  const response = await fetchWithAuth(`${API_V1_BASE_URL}/alerts/${alertId}`, {
    method: "DELETE",
  });
  if (!response.ok) throw new Error("Failed to delete alert");
  return response.json().catch(() => ({}));
};

export const updateAlert = async (
  alertId: string | number,
  payload: UpdateAlertPayload,
) => {
  const response = await fetchWithAuth(`${API_V1_BASE_URL}/alerts/${alertId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error("Failed to update alert");
  return response.json();
};

export type TelegramConnection = {
  connected: boolean;
  chat_type?: string;
  chat_title?: string;
  updated_at?: string;
};

export const createTelegramLink = async (): Promise<{ url: string; expires_in: number }> => {
  const response = await fetchWithAuth(`${API_V1_BASE_URL}/telegram/link`, {
    method: "POST",
  });
  if (!response.ok) throw new Error("Failed to create Telegram connection link");
  const result = await response.json();
  return result.data;
};

export const getTelegramConnection = async (): Promise<TelegramConnection> => {
  const response = await fetchWithAuth(`${API_V1_BASE_URL}/telegram/connection`);
  if (!response.ok) throw new Error("Failed to check Telegram connection");
  const result = await response.json();
  return result.data;
};

export const disconnectTelegram = async (): Promise<void> => {
  const response = await fetchWithAuth(`${API_V1_BASE_URL}/telegram/connection`, {
    method: "DELETE",
  });
  if (!response.ok) throw new Error("Failed to disconnect Telegram");
};

export type PolymarketPriceHistoryPoint = {
  t: number;
  p: number;
};

export type PolymarketPriceHistoryResponse = {
  history: PolymarketPriceHistoryPoint[];
};

export type PolymarketPriceHistoryInterval =
  | "max"
  | "all"
  | "1m"
  | "1w"
  | "1d"
  | "6h"
  | "1h";

export const getPolymarketPricesHistory = async (params: {
  market: string;
  startTs?: number;
  endTs?: number;
  interval?: PolymarketPriceHistoryInterval;
}): Promise<PolymarketPriceHistoryResponse> => {
  const { market, startTs, endTs, interval } = params;
  if (!market?.trim()) {
    throw new Error("Missing CLOB token id");
  }

  const hasRange = startTs !== undefined || endTs !== undefined;
  if (!interval && !hasRange) {
    throw new Error("Missing price history interval or time range");
  }
  if (
    hasRange &&
    (typeof startTs !== "number" ||
      typeof endTs !== "number" ||
      !Number.isFinite(startTs) ||
      !Number.isFinite(endTs) ||
      startTs < 0 ||
      endTs <= startTs)
  ) {
    throw new Error("Invalid price history time range");
  }

  const url = new URL(`${API_V1_BASE_URL}/polymarket/prices-history`);
  url.searchParams.set("market", market);
  if (interval) {
    url.searchParams.set("interval", interval);
  } else {
    url.searchParams.set("startTs", String(Math.floor(startTs!)));
    url.searchParams.set("endTs", String(Math.floor(endTs!)));
  }

  const response = await interceptorFetch(url.toString(), { method: "GET" });
  if (!response.ok) {
    throw new Error(`Failed to fetch price history (${response.status})`);
  }

  const res = (await response.json()) as unknown;
  const payload =
    res && typeof res === "object" && "data" in res
      ? (res as { data: unknown }).data
      : res;

  if (!payload || typeof payload !== "object" || !("history" in payload)) {
    throw new Error("Unexpected price history response");
  }

  return payload as PolymarketPriceHistoryResponse;
};

export type PolymarketPricesHistoriesResponse = {
  history_a: PolymarketPriceHistoryPoint[];
  history_b: PolymarketPriceHistoryPoint[];
  /** Largest bucket width (seconds) reported by the server, 0 if unknown. */
  resolution_seconds: number;
};

/**
 * Bucket widths (seconds) named by Polymarket's `GET /v2/prices-history` docs.
 * The API accepts any integer in 60–86400; these are the grain-aligned values.
 */
export const POLYMARKET_BUCKET_SECONDS = [60, 300, 1800, 10800, 43200] as const;
export type PolymarketBucketSeconds = (typeof POLYMARKET_BUCKET_SECONDS)[number];

/** `bucket_seconds` range accepted by the API. */
export const POLYMARKET_MIN_BUCKET_SECONDS = 60;
export const POLYMARKET_MAX_BUCKET_SECONDS = 86400;

/** Relative windows accepted by `interval` (case-sensitive). */
export const POLYMARKET_INTERVALS: readonly PolymarketPriceHistoryInterval[] = [
  "max",
  "all",
  "1m",
  "1w",
  "1d",
  "6h",
  "1h",
];

/** Explicit `start`/`end` windows are capped at 15 days per request. */
export const POLYMARKET_MAX_RANGE_SECONDS = 15 * 24 * 60 * 60;

/** Smallest explicit `bucket_seconds` the API accepts per relative interval. */
export const POLYMARKET_INTERVAL_BUCKET_FLOOR: Partial<
  Record<PolymarketPriceHistoryInterval, number>
> = {
  max: 600,
  all: 600,
  "1m": 600,
  "1w": 300,
};

/** A point as `{t, p}` or as Polymarket v2's `{timestamp, price, resolution_seconds}`. */
type RawPricePoint = {
  t?: unknown;
  p?: unknown;
  timestamp?: unknown;
  price?: unknown;
  resolution_seconds?: unknown;
};

const normalizePricePoints = (
  raw: unknown,
): { points: PolymarketPriceHistoryPoint[]; resolution: number } => {
  const points: PolymarketPriceHistoryPoint[] = [];
  let resolution = 0;
  if (!Array.isArray(raw)) return { points, resolution };

  for (const item of raw as RawPricePoint[]) {
    if (!item || typeof item !== "object") continue;
    const t = Number(item.t ?? item.timestamp);
    const p = Number(item.p ?? item.price);
    if (!Number.isFinite(t) || !Number.isFinite(p)) continue;
    points.push({ t, p });
    const res = Number(item.resolution_seconds);
    if (Number.isFinite(res) && res > resolution) resolution = res;
  }
  return { points, resolution };
};

/**
 * Fetch price history for two outcome tokens through our backend
 * (`POST /v1/polymarket/prices-histories`).
 *
 * Inputs follow Polymarket's `GET /v2/prices-history`
 * (https://docs.polymarket.com/api-reference/markets/get-a-tokens-price-history):
 * - exactly one window form: `interval` (1h, 6h, 1d, 1w, 1m, all, max), or
 *   `start` (inclusive, epoch seconds) with an optional `end` (exclusive);
 * - an explicit window spans at most 15 days (callers chunk longer ranges);
 *   `start` alone means "until now", so it may be at most 15 days ago;
 * - a 0 bound is invalid;
 * - `bucket_seconds` is an integer in 60–86400, at least 600 for
 *   `max`/`all`/`1m` and 300 for `1w`; omitted, the server picks the grain.
 */
export const getPolymarketPricesHistories = async (params: {
  market_a: string;
  market_b: string;
  start?: number;
  end?: number;
  interval?: PolymarketPriceHistoryInterval;
  bucketSeconds?: number;
  signal?: AbortSignal;
}): Promise<PolymarketPricesHistoriesResponse> => {
  const { start, end, interval, bucketSeconds, signal } = params;
  const market_a = params.market_a?.trim();
  const market_b = params.market_b?.trim();
  if (!market_a || !market_b) {
    throw new Error("Missing CLOB token id");
  }

  // Validate everything before the request, so the upstream API never sees a
  // value it would reject with 400 invalid_request.
  const body: Record<string, string | number> = { market_a, market_b };

  if (interval !== undefined) {
    if (!POLYMARKET_INTERVALS.includes(interval)) {
      throw new Error(`Invalid price history interval: ${String(interval)}`);
    }
    if (start !== undefined || end !== undefined) {
      throw new Error("Use either an interval or a start/end range, not both");
    }
    body.interval = interval;
  } else {
    if (start === undefined) {
      throw new Error("Missing price history interval or start time");
    }
    // Floor first so the values checked are the values sent (epoch seconds).
    const startSec = Math.floor(Number(start));
    if (!Number.isSafeInteger(startSec) || startSec <= 0) {
      throw new Error("Invalid start timestamp");
    }
    // Without `end` the window runs until now.
    let endSec = Math.floor(Date.now() / 1000);
    if (end !== undefined) {
      endSec = Math.floor(Number(end));
      if (!Number.isSafeInteger(endSec) || endSec <= 0) {
        throw new Error("Invalid end timestamp");
      }
    }
    if (endSec <= startSec) {
      throw new Error("Price history end must be after start");
    }
    if (endSec - startSec > POLYMARKET_MAX_RANGE_SECONDS) {
      throw new Error("Price history range cannot exceed 15 days per request");
    }
    body.start_ts = startSec;
    if (end !== undefined) body.end_ts = endSec;
  }

  if (bucketSeconds !== undefined) {
    if (
      !Number.isInteger(bucketSeconds) ||
      bucketSeconds < POLYMARKET_MIN_BUCKET_SECONDS ||
      bucketSeconds > POLYMARKET_MAX_BUCKET_SECONDS
    ) {
      throw new Error(
        `bucket_seconds must be an integer between ${POLYMARKET_MIN_BUCKET_SECONDS} and ${POLYMARKET_MAX_BUCKET_SECONDS}`,
      );
    }
    const floor = interval ? POLYMARKET_INTERVAL_BUCKET_FLOOR[interval] : undefined;
    if (floor && bucketSeconds < floor) {
      throw new Error(`bucket_seconds must be at least ${floor} for interval ${interval}`);
    }
    body.bucket_seconds = bucketSeconds;
  }

  const url = new URL("/v1/polymarket/prices-histories", API_BASE_URL);
  const response = await interceptorFetch(url.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) {
    const errBody = (await response.json().catch(() => null)) as {
      error?: unknown;
      parameter?: unknown;
    } | null;
    const detail =
      errBody && typeof errBody === "object" && errBody.error
        ? String(errBody.error)
        : `status ${response.status}`;
    const param = errBody?.parameter ? ` (${String(errBody.parameter)})` : "";
    throw new Error(`Failed to fetch price history: ${detail}${param}`);
  }

  const res = (await response.json()) as unknown;

  // unwrap data envelope if present
  let payload = res;
  if (payload && typeof payload === "object" && "data" in payload) {
    payload = (payload as { data: unknown }).data;
  }

  let historyMap: Record<string, unknown> = {};
  if (
    payload &&
    typeof payload === "object" &&
    "history" in payload &&
    payload.history &&
    typeof payload.history === "object"
  ) {
    historyMap = payload.history as Record<string, unknown>;
  }

  const a = normalizePricePoints(historyMap[market_a]);
  const b = normalizePricePoints(historyMap[market_b]);

  return {
    history_a: a.points,
    history_b: b.points,
    resolution_seconds: Math.max(a.resolution, b.resolution),
  };
};

export type PolymarketGammaTag = {
  label?: string;
};

export type PolymarketGammaSearchMarket = {
  id: string;
  question?: string;
  slug?: string;
  image?: string;
  icon?: string;
  outcomes?: string; // JSON string array
  outcomePrices?: string; // JSON string array
  // Orderbook-ish fields (present in some responses)
  lastTradePrice?: number;
  bestBid?: number;
  bestAsk?: number;
  groupItemTitle?: string;
  active?: boolean;
  closed?: boolean;
  volumeNum?: number;
  tags?: PolymarketGammaTag[];
  events?: Array<{
    title?: string;
    tags?: PolymarketGammaTag[];
  }>;
};

export type PolymarketGammaSearchEvent = {
  id: string;
  title?: string;
  slug?: string;
  ticker?: string;
  image?: string;
  icon?: string;
  active?: boolean;
  closed?: boolean;
  tags?: PolymarketGammaTag[];
  markets?: PolymarketGammaSearchMarket[];
};

export type PolymarketGammaPagination = {
  hasMore: boolean;
  totalResults: number;
};

export type PolymarketGammaPublicSearchResponse = {
  events?: PolymarketGammaSearchEvent[];
  markets?: PolymarketGammaSearchMarket[];
  pagination?: PolymarketGammaPagination;
};

type PolymarketGammaPublicSearchEnvelope = {
  data?: PolymarketGammaPublicSearchResponse;
};

export const searchPolymarketPublic = async (params: {
  q: string;
  keepClosedMarkets?: boolean;
  limitPerType?: number;
  page?: number;
}): Promise<PolymarketGammaPublicSearchResponse> => {
  const { q, keepClosedMarkets, limitPerType, page } = params;

  const query = (q ?? "").trim();
  if (!query) {
    return { events: [], markets: [] };
  }

  const base = normalizeBaseUrl(API_BASE_URL);
  const url = new URL("/v1/profile/market-search", `${base}/`);
  url.searchParams.set("q", query);
  if (keepClosedMarkets === true) {
    url.searchParams.set("keep_closed_markets", "1");
  }
  if (Number.isFinite(limitPerType) && (limitPerType ?? 0) > 0) {
    url.searchParams.set("limit_per_type", String(Math.floor(limitPerType!)));
  }
  if (Number.isFinite(page) && (page ?? 0) > 0) {
    url.searchParams.set("page", String(Math.floor(page!)));
  }

  const response = await fetchWithAuth(url.toString(), {
    method: "POST",
    headers: {
      Accept: "application/json",
    },
  });
  if (!response.ok) {
    throw new Error(`Failed to search Polymarket (${response.status})`);
  }

  const res = (await response.json()) as unknown;
  if (!res || typeof res !== "object") {
    throw new Error("Unexpected Polymarket search response");
  }

  const envelope = res as PolymarketGammaPublicSearchEnvelope;
  if (envelope?.data && typeof envelope.data === "object") {
    return envelope.data;
  }

  // Backwards-compat if the backend returns the raw shape.
  return res as PolymarketGammaPublicSearchResponse;
};

// correlation graph
export type SelectMarketOption = {
  name: string;
  event: PolymarketGammaSearchEvent | null;
  market: PolymarketGammaSearchMarket | null;
  isSelected: boolean;
};
