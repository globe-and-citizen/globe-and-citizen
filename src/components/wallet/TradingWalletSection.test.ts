// @vitest-environment happy-dom
import {
  RouterLinkStub,
  enableAutoUnmount,
  flushPromises,
} from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getUserWallet, unlinkWallet } from "@/api/wallet";
import TradingWalletSection from "./TradingWalletSection.vue";
import { LINK, SIGNED_IN_USER, mountSignedIn } from "./walletTestSetup";

vi.mock("@/api/wallet", () => ({
  getUserWallet: vi.fn(),
  unlinkWallet: vi.fn(),
}));

enableAutoUnmount(afterEach);

async function mountSection() {
  const wrapper = mountSignedIn(TradingWalletSection, {
    userId: SIGNED_IN_USER.id,
  });
  await flushPromises();
  return wrapper;
}

function findInDocument(selector: string): HTMLElement {
  const element = document.body.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`${selector} is not in the document`);
  return element;
}

describe("TradingWalletSection", () => {
  beforeEach(() => {
    vi.mocked(getUserWallet).mockReset().mockResolvedValue(LINK);
    vi.mocked(unlinkWallet).mockReset().mockResolvedValue();
  });

  it("shows the linked wallet shortened only", async () => {
    const wrapper = await mountSection();

    expect(wrapper.find('[data-test="wallet"]').text()).toBe("0xf39f…2266");
    expect(wrapper.html()).not.toContain(LINK.wallet_address);
    expect(wrapper.text()).not.toContain("Copy");
    expect(wrapper.find('[data-test="linked-at"]').text()).toBe(
      "Linked on December 2, 2026",
    );
  });

  it("offers to link a wallet when none is linked", async () => {
    vi.mocked(getUserWallet).mockResolvedValue(null);

    const wrapper = await mountSection();

    expect(wrapper.find('[data-test="no-wallet"]').exists()).toBe(true);
    expect(wrapper.findComponent(RouterLinkStub).props("to")).toBe(
      "/link-wallet?returnTo=%2Fprofile%2Fprofile-settings",
    );
  });

  it("unlinks the wallet once confirmed, then shows it is gone", async () => {
    const wrapper = await mountSection();
    vi.mocked(getUserWallet).mockResolvedValue(null);

    await wrapper.find('[data-test="unlink"]').trigger("click");
    await flushPromises();
    findInDocument('[data-test="confirm-unlink"]').click();
    await flushPromises();

    expect(unlinkWallet).toHaveBeenCalledOnce();
    expect(wrapper.find('[data-test="no-wallet"]').exists()).toBe(true);
  });

  it("names the wallet shortened in the unlink confirmation", async () => {
    const wrapper = await mountSection();

    await wrapper.find('[data-test="unlink"]').trigger("click");
    await flushPromises();

    expect(document.body.textContent).toContain(
      "0xf39f…2266 will no longer be linked",
    );
    expect(document.body.innerHTML).not.toContain(LINK.wallet_address);
  });

  it("keeps the wallet when the unlink is cancelled", async () => {
    const wrapper = await mountSection();

    await wrapper.find('[data-test="unlink"]').trigger("click");
    await flushPromises();
    findInDocument('[data-test="cancel-unlink"]').click();
    await flushPromises();

    expect(unlinkWallet).not.toHaveBeenCalled();
    expect(wrapper.find('[data-test="wallet"]').exists()).toBe(true);
  });
});
