// @vitest-environment happy-dom
import { ref, shallowRef } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AnalystBoard from "./AnalystBoard.vue";
import { snapshot, type Book } from "./book";
const live = {
  book: shallowRef<Book | null>(null),
  ready: ref(false),
  status: ref("Select a market"),
  retry: vi.fn(),
};
vi.mock("./useAnalystBook", () => ({ useAnalystBook: () => live }));
vi.mock("./MarketSelector.vue", () => ({
  default: { template: "<div>Market selector</div>" },
}));
vi.mock("./BetaDistribution.vue", () => ({
  default: {
    props: ["summary", "name"],
    template: '<div class="distribution">{{ name }} {{ summary.mean }}</div>',
  },
}));
let wrapper: ReturnType<typeof mount>;
beforeEach(() => {
  vi.useFakeTimers();
  live.book.value = null;
  live.ready.value = false;
});
afterEach(() => {
  wrapper?.unmount();
  vi.useRealTimers();
});
function book(bidSize = "10") {
  return snapshot({
    asset_id: "123",
    market: "condition",
    timestamp: "1797860000000",
    tick_size: ".01",
    bids: [{ price: ".4", size: bidSize }],
    asks: [{ price: ".5", size: "10" }],
  });
}
describe("Analyst Board interactions", () => {
  it("expands all depth visibly and collapses back to the best levels", async () => {
    wrapper = mount(AnalystBoard);
    const depth = book();
    depth.asks = Array.from({ length: 150 }, (_, i) => ({
      price: 0.5 + i / 1000,
      size: 10,
    }));
    depth.bids = Array.from({ length: 4 }, (_, i) => ({
      price: 0.4 - i / 100,
      size: 10,
    }));
    live.book.value = depth;
    await vi.advanceTimersByTimeAsync(250);
    expect(wrapper.findAll("tbody tr")).toHaveLength(24);
    expect(wrapper.text()).toContain("Showing 24 of 154 levels");
    await wrapper.get('[data-test="depth-toggle"]').trigger("click");
    expect(wrapper.findAll("tbody tr")).toHaveLength(154);
    expect(wrapper.get("#board-order-book").classes()).toContain("max-h-none");
    expect(
      wrapper.get('[data-test="depth-toggle"]').attributes("aria-expanded"),
    ).toBe("true");
    expect(wrapper.text()).toContain("Showing 154 of 154 levels");
    await wrapper.get('[data-test="depth-toggle"]').trigger("click");
    expect(wrapper.findAll("tbody tr")).toHaveLength(24);
    expect(wrapper.get("#board-order-book").classes()).toContain("max-h-72");
  });

  it("accepts both UI endpoints and sub-1% values without treating an empty input as zero", async () => {
    wrapper = mount(AnalystBoard);
    expect(
      wrapper.get('[aria-label="Point estimate slider"]').attributes(),
    ).toMatchObject({ min: "0", max: "100" });
    expect(wrapper.text()).toContain("0 (0%)");
    expect(wrapper.text()).toContain("1 (100%)");
    await wrapper.get("#board-point").setValue("0");
    expect(wrapper.get('[data-test="analyst-panel"]').text()).toContain("1e-8");
    await wrapper.get("#board-point").setValue("100");
    expect(wrapper.get('[data-test="analyst-panel"]').text()).toContain(
      "0.99999999",
    );
    await wrapper.get("#board-point").setValue("0.45");
    expect(wrapper.get('[data-test="analyst-panel"]').text()).toContain(
      "0.0045",
    );
    await wrapper.get("#board-point").setValue("");
    expect(wrapper.findAll(".distribution")).toHaveLength(0);
    expect(wrapper.get('[data-test="analyst-panel"]').text()).toContain(
      "Enter a point estimate",
    );
  });

  it("freezes full depth, recalculates Top K against it, and resumes live", async () => {
    wrapper = mount(AnalystBoard);
    live.book.value = book();
    live.ready.value = true;
    await vi.advanceTimersByTimeAsync(250);
    await flushPromises();
    expect(wrapper.get('[data-test="total-depth"]').text()).toBe("$9.00");
    await wrapper.get('[data-test="capture"]').trigger("click");
    live.book.value = book("100");
    await vi.advanceTimersByTimeAsync(250);
    expect(wrapper.get('[data-test="total-depth"]').text()).toBe("$9.00");
    await wrapper.get("#board-k").setValue("0");
    expect(wrapper.get('[data-test="total-depth"]').text()).toBe("$0.00");
    expect(wrapper.get('[data-test="market-panel"]').text()).toContain(
      "Select at least one",
    );
    await wrapper.get("#board-k").setValue("1");
    expect(wrapper.get('[data-test="total-depth"]').text()).toBe("$9.00");
    await wrapper.get('[data-test="resume"]').trigger("click");
    expect(wrapper.get('[data-test="total-depth"]').text()).toBe("$45.00");
  });
  it("updates analyst input, rejects invalid inputs, and disables capture on disconnect", async () => {
    wrapper = mount(AnalystBoard);
    await wrapper.get("#board-point").setValue("20");
    expect(wrapper.get('[data-test="analyst-panel"]').text()).toContain("0.2");
    await wrapper.get("#board-point").setValue("-1");
    expect(wrapper.get('[data-test="analyst-panel"]').text()).toContain(
      "Enter a point estimate",
    );
    expect(
      wrapper.get('[data-test="capture"]').attributes("disabled"),
    ).toBeDefined();
    live.book.value = book();
    live.ready.value = true;
    await vi.advanceTimersByTimeAsync(250);
    expect(wrapper.findAll(".distribution")).toHaveLength(1);
    live.book.value = { ...book(), synchronized: false };
    live.ready.value = false;
    await flushPromises();
    expect(wrapper.findAll(".distribution")).toHaveLength(0);
    expect(wrapper.get('[data-test="market-panel"]').text()).toContain(
      "synchronized",
    );
  });
});
