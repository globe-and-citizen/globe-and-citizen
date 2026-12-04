// @vitest-environment happy-dom
import { enableAutoUnmount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getUserWallet, unlinkWallet } from "@/api/wallet";
import { WalletApiError } from "@/models/Wallet";
import { NETWORK_ERROR_MESSAGE } from "@/utils/walletLink";
import UnlinkWalletPanel from "./UnlinkWalletPanel.vue";
import {
  LINK,
  OTHER_WALLET,
  SIGNED_IN_USER,
  WALLET,
  mountSignedIn,
} from "./walletTestSetup";

vi.mock("@/api/wallet", () => ({
  getUserWallet: vi.fn(),
  unlinkWallet: vi.fn(),
}));

enableAutoUnmount(afterEach);

async function mountPanel() {
  const wrapper = mountSignedIn(UnlinkWalletPanel, {
    address: WALLET,
    userId: SIGNED_IN_USER.id,
  });
  await flushPromises();
  return wrapper;
}

function unlinkButton(wrapper: Awaited<ReturnType<typeof mountPanel>>) {
  return wrapper.find("button");
}

describe("UnlinkWalletPanel", () => {
  beforeEach(() => {
    vi.mocked(getUserWallet).mockReset().mockResolvedValue(LINK);
    vi.mocked(unlinkWallet).mockReset().mockResolvedValue();
  });

  it("offers to unlink the wallet linked to the account", async () => {
    const wrapper = await mountPanel();

    expect(wrapper.find('[data-test="wallet"]').text()).toBe("0xF39F…2266");
    expect(unlinkButton(wrapper).text()).toBe("Unlink this wallet");
  });

  it("unlinks the wallet, shows the success state and reports it once", async () => {
    const wrapper = await mountPanel();
    vi.mocked(getUserWallet).mockResolvedValue(null);

    await unlinkButton(wrapper).trigger("click");
    await flushPromises();

    expect(unlinkWallet).toHaveBeenCalledOnce();
    expect(wrapper.find('[data-test="success"]').text()).toContain(
      "no longer linked",
    );
    expect(wrapper.emitted("unlinked")).toEqual([[WALLET]]);
  });

  it("says an account without a wallet is already unlinked and reports it", async () => {
    vi.mocked(getUserWallet).mockResolvedValue(null);

    const wrapper = await mountPanel();

    expect(wrapper.find('[data-test="success"]').text()).toContain(
      "already unlinked",
    );
    expect(wrapper.emitted("unlinked")).toEqual([[WALLET]]);
  });

  it("offers nothing destructive when the account has another wallet", async () => {
    vi.mocked(getUserWallet).mockResolvedValue({
      ...LINK,
      wallet_address: OTHER_WALLET,
    });

    const wrapper = await mountPanel();

    expect(wrapper.find('[data-test="other-wallet"]').text()).toContain(
      "0x7099…79c8",
    );
    expect(unlinkButton(wrapper).exists()).toBe(false);
    expect(wrapper.emitted("unlinked")).toBeUndefined();
  });

  it("shows a network error when the account cannot be checked", async () => {
    vi.mocked(getUserWallet).mockRejectedValue(
      new TypeError("Failed to fetch"),
    );

    const wrapper = await mountPanel();

    expect(wrapper.find('[data-test="error"]').text()).toBe(
      NETWORK_ERROR_MESSAGE,
    );
    expect(wrapper.emitted("unlinked")).toBeUndefined();
  });

  it("shows a refused unlink and keeps the button", async () => {
    vi.mocked(unlinkWallet).mockRejectedValue(
      new WalletApiError(500, "internal server error"),
    );
    const wrapper = await mountPanel();

    await unlinkButton(wrapper).trigger("click");
    await flushPromises();

    expect(wrapper.find('[data-test="error"]').text()).toContain(
      "refused the request (internal server error)",
    );
    expect(unlinkButton(wrapper).exists()).toBe(true);
    expect(wrapper.emitted("unlinked")).toBeUndefined();
  });
});
