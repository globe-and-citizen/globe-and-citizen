// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WebSocketManager } from "./webSocketsUtil";
class Socket {
  static OPEN = 1;
  static CONNECTING = 0;
  readyState = 0;
  onopen?: () => void;
  onclose?: () => void;
  onmessage?: (event: { data: string }) => void;
  send = vi.fn();
  close = vi.fn(() => {
    this.readyState = 3;
    this.onclose?.();
  });
  constructor() {
    sockets.push(this);
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
}
let sockets: Socket[] = [];
let manager: WebSocketManager | undefined;
beforeEach(() => {
  vi.useFakeTimers();
  sockets = [];
  vi.stubGlobal("WebSocket", Socket);
});
afterEach(() => {
  manager?.disconnect();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
describe("market WebSocket lifecycle", () => {
  it("exposes optional connection states and keeps array messages ordered", () => {
    const message = vi.fn(),
      state = vi.fn();
    manager = new WebSocketManager(
      "wss://example.com",
      "market",
      ["123"],
      undefined,
      message,
      state,
    );
    manager.connect();
    sockets[0].open();
    expect(state).toHaveBeenCalledWith("open");
    expect(JSON.parse(sockets[0].send.mock.calls[0][0])).toMatchObject({
      assets_ids: ["123"],
      custom_feature_enabled: true,
    });
    sockets[0].onmessage?.({
      data: '[{"event_type":"book"},{"event_type":"price_change"}]',
    });
    expect(message.mock.calls.map((c) => c[0].event_type)).toEqual([
      "book",
      "price_change",
    ]);
    sockets[0].onmessage?.({ data: "PONG" });
    expect(message).toHaveBeenCalledTimes(2);
    manager.disconnect();
    expect(state).toHaveBeenLastCalledWith("closed");
    vi.advanceTimersByTime(60000);
    expect(sockets).toHaveLength(1);
  });
  it("closes a silent connection and resubscribes on reconnect", () => {
    manager = new WebSocketManager("wss://example.com", "market", ["123"]);
    manager.connect();
    sockets[0].open();
    vi.advanceTimersByTime(40000);
    expect(sockets[0].close).toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(sockets).toHaveLength(2);
    sockets[1].open();
    expect(JSON.parse(sockets[1].send.mock.calls[0][0]).assets_ids).toEqual([
      "123",
    ]);
  });
  it("retains a healthy quiet book while heartbeats respond", () => {
    manager = new WebSocketManager("wss://example.com", "market", ["123"]);
    manager.connect();
    sockets[0].open();
    for (let i = 0; i < 6; i++) {
      vi.advanceTimersByTime(10000);
      sockets[0].onmessage?.({ data: "PONG" });
    }
    expect(sockets[0].close).not.toHaveBeenCalled();
  });
});
