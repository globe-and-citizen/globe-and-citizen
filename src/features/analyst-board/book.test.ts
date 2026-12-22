import { describe, expect, it } from "vitest";
import { marketBeta, reduceBook, snapshot } from "./book";
const raw = {
  asset_id: "123",
  market: "condition",
  timestamp: "1797860000000",
  tick_size: "0.01",
  hash: "hash",
  bids: [
    { price: ".3", size: "300" },
    { price: ".4", size: "100" },
  ],
  asks: [
    { price: ".7", size: "300" },
    { price: ".5", size: "100" },
  ],
};
export const testBook = () => snapshot(raw);

describe("Top K market estimates", () => {
  it("uses weighted prices and cross-weighted microprice", () => {
    const r = marketBeta(testBook(), "max");
    // Bid capital 130 / 400; ask capital 260 / 400; microprice .4875.
    expect(r).toMatchObject({ maxBet: 260, maxExit: 130, totalDepth: 390 });
    expect(r.vwapBid).toBeCloseTo(0.325);
    expect(r.vwapAsk).toBeCloseTo(0.65);
    expect(r.distribution?.mean).toBeCloseTo(0.4875);
    expect(r.effectiveSpread).toBeCloseTo(0.315);
    const unequal = testBook();
    unequal.asks[0].size = 100;
    const u = marketBeta(unequal, "max");
    expect(u.distribution?.mean).toBeCloseTo((0.325 * 200 + 0.6 * 400) / 600);
  });
  it("selects best-first levels, allows zero, and clamps each side independently", () => {
    expect(marketBeta(testBook(), 1)).toMatchObject({
      maxBet: 50,
      maxExit: 40,
    });
    expect(marketBeta(testBook(), 0)).toMatchObject({
      distribution: null,
      totalDepth: 0,
    });
    const book = testBook();
    book.bids.pop();
    expect(marketBeta(book, 10).bids).toHaveLength(1);
    expect(marketBeta(book, 10).asks).toHaveLength(2);
    expect(() => marketBeta(book, -1)).toThrow();
    expect(() => marketBeta(book, 1.5)).toThrow();
  });
  it("rejects unavailable, empty, crossed and locked books without stale results", () => {
    const b = testBook();
    expect(
      marketBeta({ ...b, synchronized: false }, 1).distribution,
    ).toBeNull();
    expect(marketBeta({ ...b, asks: [] }, 1).distribution).toBeNull();
    expect(
      marketBeta({ ...b, asks: [{ price: 0.4, size: 1 }] }, 1).distribution,
    ).toBeNull();
    expect(
      marketBeta({ ...b, asks: [{ price: 0.3, size: 1 }] }, 1).distribution,
    ).toBeNull();
    expect(() => snapshot({ ...raw, tick_size: "NaN" })).toThrow();
    expect(() =>
      snapshot({ ...raw, bids: [{ price: ".5", size: "-1" }] }),
    ).toThrow();
  });
  it("uses real ticks and floors one-tick effective spreads", () => {
    const b = testBook();
    b.asks = [{ price: 0.41, size: 10 }];
    expect(marketBeta(b, 1).effectiveSpread).toBe(0.0001);
    expect(
      marketBeta({ ...b, tickSize: 0.001 }, 1).effectiveSpread,
    ).toBeCloseTo(0.009);
  });
});

describe("live depth reducer", () => {
  const update = (price: string, size: string, extra = {}) => ({
    event_type: "price_change",
    timestamp: "1797860001000",
    price_changes: [{ asset_id: "123", price, size, side: "BUY", ...extra }],
  });
  it("inserts, replaces and deletes levels while retaining the other side", () => {
    let b = reduceBook(testBook(), update(".45", "30"));
    expect(marketBeta(b, 1).maxExit).toBe(13.5);
    b = reduceBook(b, update(".45", "20"));
    expect(b.bids.find((l) => l.price === 0.45)?.size).toBe(20);
    b = reduceBook(b, update(".45", "0"));
    expect(b.bids).toHaveLength(2);
    expect(b.asks).toEqual(testBook().asks);
  });
  it("replaces full snapshots, handles ticks, and isolates trade events", () => {
    const b = testBook();
    expect(
      reduceBook(b, { event_type: "book", ...raw, bids: [] }).bids,
    ).toEqual([]);
    expect(
      reduceBook(b, {
        event_type: "tick_size_change",
        asset_id: "123",
        new_tick_size: ".001",
      }).tickSize,
    ).toBe(0.001);
    expect(
      reduceBook(b, {
        event_type: "last_trade_price",
        asset_id: "123",
        price: ".6",
        size: "999",
      }).bids,
    ).toEqual(b.bids);
    expect(
      reduceBook(b, { event_type: "book", ...raw, asset_id: "other" }),
    ).toBe(b);
  });
  it("requires a new snapshot after a sequence gap or epoch change", () => {
    const b = { ...testBook(), seq: 10, epoch: "epoch" };
    expect(() =>
      reduceBook(b, update(".4", "1", { seq: 12, epoch: "epoch" })),
    ).toThrow("gap");
    expect(() =>
      reduceBook(b, update(".4", "1", { seq: 11, epoch: "new" })),
    ).toThrow("epoch");
    expect(reduceBook(b, update(".4", "1", { seq: 10, epoch: "epoch" }))).toBe(
      b,
    );
    expect(
      reduceBook({ ...b, synchronized: false }, update(".4", "1")),
    ).toMatchObject({ synchronized: false, bids: b.bids });
  });
  it("does not mutate frozen copies", () => {
    const b = testBook(),
      frozen = structuredClone(b);
    reduceBook(b, update(".4", "999"));
    expect(frozen).toEqual(b);
    expect(frozen.bids.find((l) => l.price === 0.4)?.size).toBe(100);
  });
});
