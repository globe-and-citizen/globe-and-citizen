// @vitest-environment happy-dom
import { RouterLinkStub, enableAutoUnmount, flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { linkWallet, requestWalletChallenge } from "@/api/wallet";
import LinkWalletPanel from "./LinkWalletPanel.vue";
import { LINK, WALLET, mountSignedIn } from "./walletTestSetup";

vi.mock("@/api/wallet", () => ({
  requestWalletChallenge: vi.fn(async () => ({
    nonce: "0123456789abcdef0123456789abcdef",
    message: "Globe & Citizen wants you to link this wallet.",
    issued_at: "2026-12-02T20:00:00Z",
    expires_at: "2026-12-02T20:10:00Z",
  })),
  linkWallet: vi.fn(async () => LINK),
}));

enableAutoUnmount(afterEach);

describe("LinkWalletPanel without an address", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("links the wallet's active account and leads back to the profile", async () => {
    vi.stubGlobal("ethereum", {
      request: async ({ method }: { method: string }) =>
        method === "eth_requestAccounts" ? [WALLET] : "0xsignature",
    });
    const wrapper = mountSignedIn(LinkWalletPanel, { isPopup: false });

    await wrapper.find("button").trigger("click");
    await flushPromises();

    expect(requestWalletChallenge).toHaveBeenCalledWith(WALLET);
    expect(linkWallet).toHaveBeenCalledOnce();
    expect(wrapper.find('[data-test="wallet"]').text()).toBe(
      LINK.wallet_address,
    );
    expect(wrapper.find('[data-test="success"]').exists()).toBe(true);
    expect(wrapper.findComponent(RouterLinkStub).props("to")).toBe(
      "/profile/profile-settings",
    );
    expect(wrapper.emitted("linked")).toEqual([[LINK]]);
  });
});
