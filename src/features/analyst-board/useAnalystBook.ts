import { onUnmounted, ref, shallowRef, watch, type Ref } from "vue";
import statsApi from "@/lib/statsApi";
import { WebSocketManager } from "@/utils/trading/webSocketsUtil";
import { reduceBook, snapshot, type Book, type MarketMessage } from "./book";

export function useAnalystBook(token: Ref<string>) {
  const book = shallowRef<Book | null>(null);
  const status = ref("Select a market and outcome.");
  const ready = ref(false);
  let manager: WebSocketManager | null = null;
  let abort: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let generation = 0;
  let active = true;
  function cleanup() {
    generation++;
    abort?.abort();
    abort = null;
    const previous = manager;
    manager = null;
    previous?.disconnect();
    clearTimeout(timer);
    ready.value = false;
    if (book.value) book.value = { ...book.value, synchronized: false };
  }
  async function start() {
    cleanup();
    const id = token.value,
      current = generation;
    if (!id || !active) return;
    status.value = "Connecting to the order book…";
    abort = new AbortController();
    const retry = () => {
      if (current !== generation || !active) return;
      cleanup();
      status.value = "Reconnecting — waiting for a fresh full book…";
      timer = setTimeout(start, 1500);
    };
    try {
      const response = await statsApi.get<MarketMessage>(
        "/v1/polymarket/order-book",
        { params: { token_id: id }, signal: abort.signal },
      );
      if (current !== generation) return;
      const initial = snapshot(response.data);
      if (initial.assetId !== id)
        throw new Error("Unexpected outcome in order book");
      book.value = { ...initial, synchronized: false };
      manager = new WebSocketManager(
        "wss://ws-subscriptions-clob.polymarket.com",
        "market",
        [id],
        undefined,
        (raw) => {
          if (
            current !== generation ||
            !raw ||
            typeof raw !== "object" ||
            !book.value
          )
            return;
          const message = raw as MarketMessage;
          if (
            message.event_type === "market_resolved" &&
            Array.isArray(message.assets_ids) &&
            message.assets_ids.includes(id)
          ) {
            cleanup();
            status.value = "This market has resolved.";
            return;
          }
          try {
            const next = reduceBook(book.value, message);
            if (next !== book.value) book.value = next;
            ready.value = next.synchronized;
            if (ready.value) status.value = "Live — synchronized order book";
          } catch {
            retry();
          }
        },
        (state) => {
          if (current !== generation) return;
          if (state === "closed") retry();
          else status.value = "Connected — waiting for a full book…";
        },
      );
      manager.connect();
      // A connected socket without an initial snapshot must not wait indefinitely.
      timer = setTimeout(() => {
        if (!ready.value) retry();
      }, 15000);
    } catch (error) {
      if (current !== generation) return;
      const response = (error as { response?: { status?: number } }).response;
      status.value =
        response?.status === 404
          ? "No order book exists for this outcome."
          : response?.status === 429
            ? "Provider rate limited. Retry shortly."
            : "Order book unavailable. Check your connection and retry.";
    }
  }
  watch(
    token,
    () => {
      book.value = null;
      void start();
    },
    { immediate: true },
  );
  onUnmounted(() => {
    active = false;
    cleanup();
  });
  return { book, status, ready, retry: start };
}
