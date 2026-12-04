// @vitest-environment happy-dom
import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { toast } from "vue3-toastify";
import {
  LINK,
  SIGNED_IN_USER,
  WALLET,
} from "@/components/wallet/walletTestSetup";
import { useAuthStore } from "@/store/authStore";
import LinkWalletView from "./LinkWalletView.vue";

const TRADER_ORIGIN = vi.hoisted(() => {
  const origin = "http://localhost:5173";
  vi.stubEnv("VITE_WALLET_LINK_ALLOWED_ORIGINS", origin);
  return origin;
});
const TRADER_RETURN_URL = `${TRADER_ORIGIN}/portfolio?tab=open`;
const TRADER_RETURN_PARAM = encodeURIComponent(TRADER_RETURN_URL);

const { LinkWalletPanel, UnlinkWalletPanel, EmptyPage } = vi.hoisted(() => {
  const empty = (emits: string[] = []) => ({ emits, render: () => null });
  return {
    LinkWalletPanel: empty(["linked"]),
    UnlinkWalletPanel: empty(["unlinked"]),
    EmptyPage: empty(),
  };
});

vi.mock("vue3-toastify", () => ({ toast: vi.fn() }));
vi.mock("@/assets/logo.svg", () => ({ default: EmptyPage }));
vi.mock("@/components/wallet/LinkWalletPanel.vue", () => ({
  default: LinkWalletPanel,
}));
vi.mock("@/components/wallet/UnlinkWalletPanel.vue", () => ({
  default: UnlinkWalletPanel,
}));

enableAutoUnmount(afterEach);

async function mountView(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/link-wallet", component: LinkWalletView },
      { path: "/:pathMatch(.*)*", component: EmptyPage },
    ],
  });
  await router.push(path);
  const pinia = createPinia();
  useAuthStore(pinia).setUser(SIGNED_IN_USER);
  const wrapper = mount(LinkWalletView, {
    global: { plugins: [pinia, router] },
  });
  await flushPromises();
  return { wrapper, router };
}

describe("LinkWalletView", () => {
  beforeEach(() => {
    vi.mocked(toast).mockReset();
    vi.spyOn(window, "close").mockImplementation(() => {});
    vi.spyOn(window.location, "assign").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends the user back to Trader with the link result", async () => {
    const { wrapper } = await mountView(
      `/link-wallet?address=${WALLET}&returnTo=${TRADER_RETURN_PARAM}`,
    );

    wrapper.findComponent(LinkWalletPanel).vm.$emit("linked", LINK);
    await flushPromises();

    expect(window.location.assign).toHaveBeenCalledWith(
      `${TRADER_RETURN_URL}&gncWallet=linked`,
    );
  });

  it("sends the user back to Trader with the unlink result", async () => {
    const { wrapper } = await mountView(
      `/link-wallet?address=${WALLET}&action=unlink&returnTo=${TRADER_RETURN_PARAM}`,
    );

    wrapper.findComponent(UnlinkWalletPanel).vm.$emit("unlinked", WALLET);
    await flushPromises();

    expect(window.location.assign).toHaveBeenCalledWith(
      `${TRADER_RETURN_URL}&gncWallet=unlinked`,
    );
  });

  it("never closes the window when sending the user back to Trader", async () => {
    const { wrapper } = await mountView(
      `/link-wallet?address=${WALLET}&returnTo=${TRADER_RETURN_PARAM}`,
    );

    wrapper.findComponent(LinkWalletPanel).vm.$emit("linked", LINK);
    await flushPromises();

    expect(window.close).not.toHaveBeenCalled();
  });

  it("goes back to the in-app page with a confirmation once linked", async () => {
    const { wrapper, router } = await mountView(
      "/link-wallet?returnTo=%2Fprofile%2Fprofile-settings",
    );

    wrapper.findComponent(LinkWalletPanel).vm.$emit("linked", LINK);
    await flushPromises();

    expect(router.currentRoute.value.fullPath).toBe(
      "/profile/profile-settings",
    );
    expect(toast).toHaveBeenCalledWith(
      "Your wallet is now linked to your Globe & Citizen account.",
      { type: "success" },
    );
    expect(window.location.assign).not.toHaveBeenCalled();
  });

  it("cancels back to Trader without a result", async () => {
    const { wrapper } = await mountView(
      `/link-wallet?address=${WALLET}&action=unlink&returnTo=${TRADER_RETURN_PARAM}`,
    );

    expect(wrapper.get('[data-test="cancel"]').attributes("href")).toBe(
      TRADER_RETURN_URL,
    );
  });

  it("cancels back to the in-app page", async () => {
    const { wrapper } = await mountView(
      "/link-wallet?returnTo=%2Fprofile%2Fprofile-settings",
    );

    expect(wrapper.get('[data-test="cancel"]').attributes("href")).toBe(
      "/profile/profile-settings",
    );
  });

  it("offers to cancel a link without a valid address", async () => {
    const { wrapper } = await mountView(
      `/link-wallet?address=0x123&returnTo=${TRADER_RETURN_PARAM}`,
    );

    expect(wrapper.get('[data-test="cancel"]').attributes("href")).toBe(
      TRADER_RETURN_URL,
    );
  });
});
