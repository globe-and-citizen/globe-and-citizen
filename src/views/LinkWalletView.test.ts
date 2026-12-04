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
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("tells Trader the wallet is linked and leaves the popup to it", async () => {
    const opener = { postMessage: vi.fn() };
    vi.stubGlobal("opener", opener);
    const { wrapper, router } = await mountView(
      `/link-wallet?address=${WALLET}&origin=${TRADER_ORIGIN}`,
    );

    wrapper.findComponent(LinkWalletPanel).vm.$emit("linked", LINK);
    await flushPromises();

    expect(opener.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: "gnc:wallet-linked" }),
      TRADER_ORIGIN,
    );
    expect(window.close).not.toHaveBeenCalled();
    expect(router.currentRoute.value.path).toBe("/link-wallet");
  });

  it("tells Trader the wallet is unlinked and leaves the popup to it", async () => {
    const opener = { postMessage: vi.fn() };
    vi.stubGlobal("opener", opener);
    const { wrapper } = await mountView(
      `/link-wallet?address=${WALLET}&action=unlink&origin=${TRADER_ORIGIN}`,
    );

    wrapper.findComponent(UnlinkWalletPanel).vm.$emit("unlinked", WALLET);
    await flushPromises();

    expect(opener.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: "gnc:wallet-unlinked" }),
      TRADER_ORIGIN,
    );
    expect(window.close).not.toHaveBeenCalled();
  });

  it("goes back where the user was once the wallet is linked", async () => {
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
    expect(window.close).not.toHaveBeenCalled();
  });
});
