// @vitest-environment happy-dom
import { defineComponent, ref } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import statsApi from "@/lib/statsApi";
import { useAnalystBook } from "./useAnalystBook";

const sockets = vi.hoisted(
  () =>
    [] as {
      message: (raw: unknown) => void;
      state: (value: "open" | "closed") => void;
      disconnect: ReturnType<typeof vi.fn>;
    }[],
);
vi.mock("@/lib/statsApi", () => ({ default: { get: vi.fn() } }));
vi.mock("@/utils/trading/webSocketsUtil", () => ({
  WebSocketManager: class {
    constructor(
      _url: string,
      _channel: string,
      _ids: string[],
      _auth: unknown,
      message: (raw: unknown) => void,
      state: (value: "open" | "closed") => void,
    ) {
      sockets.push({ message, state, disconnect: vi.fn() });
    }
    connect() {
      sockets.at(-1)!.state("open");
    }
    disconnect() {
      sockets.at(-1)!.disconnect();
    }
  },
}));
const raw = {
  asset_id: "123",
  timestamp: "1797860000000",
  tick_size: ".01",
  market: "condition",
  bids: [{ price: ".4", size: "10" }],
  asks: [{ price: ".5", size: "10" }],
};
let wrapper: ReturnType<typeof mount>;
beforeEach(() => {
  vi.useFakeTimers();
  sockets.length = 0;
  vi.mocked(statsApi.get).mockReset();
  vi.mocked(statsApi.get).mockResolvedValue({ data: raw });
});
afterEach(() => {
  wrapper?.unmount();
  vi.useRealTimers();
});
function setup() {
  const token = ref("123");
  let feed!: ReturnType<typeof useAnalystBook>;
  wrapper = mount(
    defineComponent({
      setup() {
        feed = useAnalystBook(token);
        return () => null;
      },
    }),
  );
  return {
    token,
    get feed() {
      return feed;
    },
  };
}
describe("book connection lifecycle", () => {
  it("bootstraps through the unwrapped application client and waits for a full WS book", async () => {
    const { feed } = setup();
    await flushPromises();
    expect(feed.book.value?.tickSize).toBe(0.01);
    expect(feed.ready.value).toBe(false);
    sockets[0].message({ ...raw, event_type: "book" });
    expect(feed.ready.value).toBe(true);
    sockets[0].message({
      event_type: "price_change",
      timestamp: "1797860001000",
      price_changes: [
        { asset_id: "123", side: "BUY", price: ".4", size: "20" },
      ],
    });
    expect(feed.book.value?.bids[0].size).toBe(20);
  });
  it("invalidates depth on disconnect and obtains fresh tick metadata before resubscribing", async () => {
    const { feed } = setup();
    await flushPromises();
    sockets[0].message({ ...raw, event_type: "book" });
    sockets[0].state("closed");
    expect(feed.ready.value).toBe(false);
    expect(feed.book.value?.synchronized).toBe(false);
    vi.mocked(statsApi.get).mockResolvedValue({
      data: { ...raw, tick_size: ".001" },
    });
    await vi.advanceTimersByTimeAsync(1500);
    await flushPromises();
    sockets[1].message({ ...raw, event_type: "book", tick_size: undefined });
    expect(feed.book.value?.tickSize).toBe(0.001);
    expect(feed.ready.value).toBe(true);
  });
  it("ignores late requests and messages after switching outcomes", async () => {
    const { feed, token } = setup();
    await flushPromises();
    const previous = sockets[0];
    vi.mocked(statsApi.get).mockResolvedValue({
      data: { ...raw, asset_id: "456" },
    });
    token.value = "456";
    await flushPromises();
    previous.message({ ...raw, event_type: "book" });
    expect(feed.book.value?.assetId).toBe("456");
    wrapper.unmount();
    expect(sockets.at(-1)!.disconnect).toHaveBeenCalled();
  });
  it("reports missing books and allows explicit retries", async () => {
    vi.mocked(statsApi.get).mockRejectedValueOnce({
      response: { status: 404 },
    });
    const { feed } = setup();
    await flushPromises();
    expect(feed.status.value).toContain("No order book");
    await feed.retry();
    expect(sockets).toHaveLength(1);
  });
  it("resynchronizes on a sequence gap", async () => {
    const { feed } = setup();
    await flushPromises();
    sockets[0].message({ ...raw, event_type: "book", seq: 5, epoch: "a" });
    sockets[0].message({
      event_type: "price_change",
      price_changes: [
        {
          asset_id: "123",
          side: "BUY",
          price: ".4",
          size: "1",
          seq: 7,
          epoch: "a",
        },
      ],
    });
    expect(feed.ready.value).toBe(false);
    await vi.advanceTimersByTimeAsync(1500);
    await flushPromises();
    expect(sockets).toHaveLength(2);
  });
});
