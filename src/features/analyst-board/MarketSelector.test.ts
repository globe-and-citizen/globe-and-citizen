// @vitest-environment happy-dom
import { ref, unref } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import MarketSelector from "./MarketSelector.vue";
import SearchDialog from "@/components/HistoricalCorrelation/SearchDialog.vue";
import { searchPolymarketPublic } from "@/api/polymarket";
const data = ref<unknown>(null),
  endpointUsed = ref<unknown>(null);
vi.mock("@/queries", () => ({
  useMarketData: (endpoint: unknown) => {
    endpointUsed.value = endpoint;
    return { data, isFetching: ref(false), error: ref(null) };
  },
}));
vi.mock("@/api/polymarket", () => ({ searchPolymarketPublic: vi.fn() }));
let wrapper: ReturnType<typeof mount>;
afterEach(() => {
  wrapper?.unmount();
  data.value = null;
  vi.clearAllMocks();
});
const market = {
  id: "1",
  question: "Test event?",
  slug: "test",
  outcomes: '["Yes","No"]',
  clobTokenIds: '["123","456"]',
};
const dialogStubs = {
  Dialog: {
    props: ["open"],
    template: '<div v-if="open"><slot /></div>',
  },
  DialogTitle: { template: "<h3><slot /></h3>" },
  DialogDescription: { template: "<p><slot /></p>" },
  DialogContent: { template: "<div><slot /></div>" },
};

function setup() {
  wrapper = mount(MarketSelector, {
    props: {
      modelValue: "",
      "onUpdate:modelValue": (value: string) =>
        wrapper.setProps({ modelValue: value }),
    },
    global: {
      stubs: dialogStubs,
    },
  });
}
describe("single-market selection", () => {
  it("validates URLs, loads event metadata, and emits the selected outcome", async () => {
    setup();
    await wrapper
      .get("#board-market-url")
      .setValue("https://example.com/event/test");
    await wrapper.find("form").trigger("submit");
    expect(wrapper.text()).toContain("Enter a Polymarket");
    await wrapper
      .get("#board-market-url")
      .setValue("https://polymarket.com/event/test?foo=1");
    await wrapper.find("form").trigger("submit");
    expect(unref(endpointUsed.value)).toBe("/events/slug/test");
    data.value = { markets: [market] };
    await flushPromises();
    expect(wrapper.props()).toMatchObject({ modelValue: "123" });
    await wrapper.findAll("select")[1].setValue("456");
    expect(wrapper.props()).toMatchObject({ modelValue: "456" });
    await wrapper.find("form").trigger("submit");
    expect(wrapper.props()).toMatchObject({ modelValue: "456" });
  });
  it("handles malformed outcome metadata", async () => {
    setup();
    data.value = { ...market, outcomes: "invalid JSON" };
    await flushPromises();
    expect(wrapper.text()).toContain("no available outcome tokens");
    expect(wrapper.props()).toMatchObject({ modelValue: "" });
  });
  it("searches and loads one selected market", async () => {
    vi.mocked(searchPolymarketPublic).mockResolvedValue({
      events: [{ id: "event", title: "Test", markets: [market] }],
    });
    setup();
    await wrapper.get("button").trigger("click");
    await wrapper
      .get('input[placeholder="Search markets..."]')
      .setValue("test");
    await wrapper
      .findAll("button")
      .find((b) => b.text() === "Search")!
      .trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Events");
    expect(wrapper.text()).not.toContain("Add Market B");
    const choose = wrapper
      .findAll("button")
      .find((b) => b.text() === "Use market");
    expect(choose).toBeDefined();
    await choose!.trigger("click");
    expect(unref(endpointUsed.value)).toBe("/markets/slug/test");
  });
});

describe("shared correlation search", () => {
  it("retains independent Market A and Market B selection by default", async () => {
    vi.mocked(searchPolymarketPublic).mockResolvedValue({
      events: [{ id: "event", title: "Test", markets: [market] }],
    });
    const optionA = ref({ name: "Market A", event: null, market: null, isSelected: false });
    const optionB = ref({ name: "Market B", event: null, market: null, isSelected: false });
    wrapper = mount(SearchDialog, {
      props: { open: true, selectOptionA: optionA.value, selectOptionB: optionB.value },
      global: { stubs: dialogStubs },
    });
    await wrapper
      .get('input[placeholder="Search markets..."]')
      .setValue("test");
    await wrapper
      .findAll("button")
      .find((b) => b.text() === "Search")!
      .trigger("click");
    await flushPromises();
    await wrapper
      .findAll("button")
      .find((b) => b.text() === "Add Market A")!
      .trigger("click");
    expect(wrapper.text()).toContain("Remove Market A");
    expect(wrapper.text()).toContain("Add Market B");
    await wrapper
      .findAll("button")
      .find((b) => b.text() === "Add Market B")!
      .trigger("click");
    expect(wrapper.text()).toContain("Remove Market A");
    expect(wrapper.text()).toContain("Remove Market B");
  });
});
