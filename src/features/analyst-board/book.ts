import { summarizeBeta } from "./beta";
export interface Level {
  price: number;
  size: number;
}
export interface Book {
  assetId: string;
  market: string;
  timestamp: string;
  receivedAt: number;
  hash: string;
  tickSize: number;
  lastTradePrice: number | null;
  bids: Level[];
  asks: Level[];
  synchronized: boolean;
  epoch?: string;
  seq?: number;
}
export type TopK = number | "max";
export type MarketMessage = Record<string, unknown>;

function number(value: unknown): number {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    String(value).trim() === ""
  )
    throw new Error("Missing book number");
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error("Invalid book number");
  return n;
}
function levels(value: unknown): Level[] {
  if (!Array.isArray(value)) throw new Error("Missing depth");
  const map = new Map<number, number>();
  for (const raw of value) {
    if (!raw || typeof raw !== "object") throw new Error("Invalid level");
    const price = number(raw.price),
      size = number(raw.size);
    if (price < 0 || price > 1 || size < 0) throw new Error("Invalid depth");
    if (size > 0) map.set(price, size);
  }
  return [...map].map(([price, size]) => ({ price, size }));
}
export function snapshot(raw: MarketMessage, tickSize?: number): Book {
  const tick = raw.tick_size === undefined ? tickSize : number(raw.tick_size);
  if (!tick || tick <= 0 || tick > 1 || !raw.asset_id || !raw.timestamp)
    throw new Error("Incomplete book metadata");
  return {
    assetId: String(raw.asset_id),
    market: String(raw.market ?? ""),
    timestamp: String(raw.timestamp),
    hash: String(raw.hash ?? ""),
    tickSize: tick,
    bids: levels(raw.bids),
    asks: levels(raw.asks),
    receivedAt: Date.now(),
    lastTradePrice:
      raw.last_trade_price === undefined || raw.last_trade_price === ""
        ? null
        : number(raw.last_trade_price),
    synchronized: true,
    epoch: raw.epoch === undefined ? undefined : String(raw.epoch),
    seq: raw.seq === undefined ? undefined : number(raw.seq),
  };
}

// Throws on a gap or malformed update: the caller must obtain a new full snapshot.
export function reduceBook(book: Book, message: MarketMessage): Book {
  if (
    message.event_type === "price_change" &&
    Array.isArray(message.price_changes)
  ) {
    let next = book;
    for (const change of message.price_changes) {
      if (
        change &&
        typeof change === "object" &&
        String(change.asset_id) === book.assetId
      )
        next = reduceBook(next, {
          ...change,
          timestamp: message.timestamp,
          event_type: "level",
        });
    }
    return next;
  }
  if (String(message.asset_id) !== book.assetId) return book;
  if (message.event_type === "book") return snapshot(message, book.tickSize);
  if (!book.synchronized) return book;
  if (message.event_type === "level") {
    const seq = message.seq === undefined ? undefined : number(message.seq);
    const epoch =
      message.epoch === undefined ? book.epoch : String(message.epoch);
    if (book.epoch !== undefined && epoch !== book.epoch)
      throw new Error("Book epoch changed");
    if (seq !== undefined && book.seq !== undefined) {
      if (seq <= book.seq) return book;
      if (seq !== book.seq + 1) throw new Error("Book update gap");
    }
    const price = number(message.price),
      size = number(message.size);
    if (
      price < 0 ||
      price > 1 ||
      size < 0 ||
      !["BUY", "SELL"].includes(String(message.side))
    )
      throw new Error("Invalid depth update");
    const side = message.side === "BUY" ? "bids" : "asks";
    const updated = book[side].filter((level) => level.price !== price);
    if (size > 0) updated.push({ price, size });
    return {
      ...book,
      [side]: updated,
      seq,
      epoch,
      timestamp: String(message.timestamp ?? book.timestamp),
      receivedAt: Date.now(),
    };
  }
  if (message.event_type === "tick_size_change") {
    const tickSize = number(message.new_tick_size);
    if (tickSize <= 0 || tickSize > 1) throw new Error("Invalid tick size");
    return {
      ...book,
      tickSize,
      timestamp: String(message.timestamp ?? book.timestamp),
      receivedAt: Date.now(),
    };
  }
  if (message.event_type === "last_trade_price")
    return { ...book, lastTradePrice: number(message.price) };
  return book;
}

export function selectedDepth(book: Book, k: TopK) {
  if (k !== "max" && (!Number.isInteger(k) || k < 0))
    throw new Error("Top K must be a nonnegative integer");
  const select = (side: Level[], descending: boolean) => {
    const ordered = [...side].sort((a, b) =>
      descending ? b.price - a.price : a.price - b.price,
    );
    return k === "max" ? ordered : ordered.slice(0, k);
  };
  return { bids: select(book.bids, true), asks: select(book.asks, false) };
}
export function marketBeta(book: Book, k: TopK) {
  const depth = selectedDepth(book, k);
  const capital = (side: Level[]) =>
    side.reduce((s, l) => s + l.price * l.size, 0);
  const quantity = (side: Level[]) => side.reduce((s, l) => s + l.size, 0);
  const maxBet = capital(depth.asks),
    maxExit = capital(depth.bids);
  const totals = { ...depth, maxBet, maxExit, totalDepth: maxBet + maxExit };
  const unavailable = (reason: string) => ({
    ...totals,
    distribution: null,
    reason,
    vwapBid: null,
    vwapAsk: null,
    effectiveSpread: null,
  });
  if (k === 0)
    return unavailable(
      "Select at least one price level to estimate market beliefs.",
    );
  if (!book.synchronized)
    return unavailable("Waiting for a synchronized order book.");
  const qBid = quantity(depth.bids),
    qAsk = quantity(depth.asks);
  if (qBid <= 0 || qAsk <= 0)
    return unavailable("Both sides need positive resting depth.");
  if (depth.asks[0].price <= depth.bids[0].price)
    return unavailable("The order book is crossed or locked.");
  const vwapBid = maxExit / qBid,
    vwapAsk = maxBet / qAsk;
  const mean = (vwapBid * qAsk + vwapAsk * qBid) / (qBid + qAsk);
  if (!(mean > 0 && mean < 1))
    return unavailable("Market probability must be strictly between 0 and 1.");
  const effectiveSpread = Math.max(vwapAsk - vwapBid - book.tickSize, 0.0001);
  const kappa = Math.max(
    (2 * Math.sqrt(mean * (1 - mean))) / effectiveSpread - 1,
    0.001,
  );
  return {
    ...totals,
    vwapBid,
    vwapAsk,
    effectiveSpread,
    reason: "",
    distribution: summarizeBeta(mean * kappa, (1 - mean) * kappa),
  };
}
