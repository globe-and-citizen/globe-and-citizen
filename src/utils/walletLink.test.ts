import { describe, expect, it, vi } from "vitest";
import { WalletApiError, type WalletLink } from "@/models/Wallet";
import {
  type Eip1193Provider,
  type WalletLinkApi,
  WalletLinkError,
  WALLET_LINKED_MESSAGE_TYPE,
  WALLET_UNLINKED_MESSAGE_TYPE,
  linkInjectedWallet,
  matchLinkedWallet,
  notifyOpener,
  parseAllowedOrigins,
  parseReturnPath,
  parseWalletPageRequest,
  walletLinkedMessage,
  walletUnlinkedMessage,
} from "./walletLink";

const WALLET = "0xF39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const OTHER_WALLET = "0x70997970c51812dc3a010c7d01b50e0d17dc79c8";
const CHALLENGE_MESSAGE =
  "Globe & Citizen wants you to link this wallet to your account.\n\nWallet: 0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266";
const SIGNATURE = "0xsignature";
const TRADER_ORIGIN = "https://trader.example.com";

const LINK: WalletLink = {
  user_id: 42,
  username: "jdoe",
  display_name: "Jane Doe",
  wallet_address: WALLET.toLowerCase(),
  linked_at: "2026-12-02T20:01:12Z",
};

function fakeProvider({
  accounts = [WALLET],
  onSign = async () => SIGNATURE,
}: {
  accounts?: string[];
  onSign?: (params: unknown[]) => Promise<unknown>;
} = {}): Eip1193Provider {
  return {
    request: vi.fn(async ({ method, params = [] }) => {
      if (method === "eth_requestAccounts") return accounts;
      if (method === "personal_sign") return onSign(params);
      throw new Error(`unexpected method ${method}`);
    }),
  };
}

function fakeApi(
  link: WalletLinkApi["link"] = async () => LINK,
): WalletLinkApi {
  return {
    requestChallenge: vi.fn(async () => ({
      nonce: "0123456789abcdef0123456789abcdef",
      message: CHALLENGE_MESSAGE,
      issued_at: "2026-12-02T20:00:00Z",
      expires_at: "2026-12-02T20:10:00Z",
    })),
    link: vi.fn(link),
  };
}

function rejectionOf(promise: Promise<unknown>): Promise<WalletLinkError> {
  return promise.then(
    () => {
      throw new Error("expected the promise to reject");
    },
    (error: WalletLinkError) => error,
  );
}

function decodeHexUtf8(hex: string): string {
  const bytes = hex
    .slice(2)
    .match(/../g)!
    .map((pair) => parseInt(pair, 16));
  return new TextDecoder().decode(new Uint8Array(bytes));
}

describe("linkInjectedWallet", () => {
  it("refuses a wallet whose active account is not the address to link", async () => {
    const api = fakeApi();

    const error = await rejectionOf(
      linkInjectedWallet({
        provider: fakeProvider({ accounts: [OTHER_WALLET] }),
        address: WALLET,
        api,
      }),
    );

    expect(error.kind).toBe("wrong-account");
    expect(error.message).toBe(OTHER_WALLET);
    expect(api.requestChallenge).not.toHaveBeenCalled();
  });

  it("accepts the active account whatever its letter case", async () => {
    const link = await linkInjectedWallet({
      provider: fakeProvider({ accounts: [WALLET.toLowerCase()] }),
      address: WALLET,
      api: fakeApi(),
    });

    expect(link).toEqual(LINK);
  });

  it("signs the server message byte for byte and sends the signature", async () => {
    const onSign = vi.fn<(params: unknown[]) => Promise<unknown>>(
      async () => SIGNATURE,
    );
    const api = fakeApi();

    await linkInjectedWallet({
      provider: fakeProvider({ onSign }),
      address: WALLET,
      api,
    });

    const [hexMessage, signer] = onSign.mock.calls[0][0] as [string, string];
    expect(decodeHexUtf8(hexMessage)).toBe(CHALLENGE_MESSAGE);
    expect(signer).toBe(WALLET);
    expect(api.link).toHaveBeenCalledWith({
      address: WALLET,
      message: CHALLENGE_MESSAGE,
      signature: SIGNATURE,
    });
  });

  it("reports a signature the user declined", async () => {
    const api = fakeApi();

    const error = await rejectionOf(
      linkInjectedWallet({
        provider: fakeProvider({
          onSign: async () => {
            throw { code: 4001, message: "User rejected the request." };
          },
        }),
        address: WALLET,
        api,
      }),
    );

    expect(error.kind).toBe("rejected");
    expect(api.link).not.toHaveBeenCalled();
  });

  it("reports a wallet already linked to another account (409)", async () => {
    const error = await rejectionOf(
      linkInjectedWallet({
        provider: fakeProvider(),
        address: WALLET,
        api: fakeApi(async () => {
          throw new WalletApiError(409, "wallet is linked to another account");
        }),
      }),
    );

    expect(error.kind).toBe("already-linked");
  });

  it("reports an expired challenge", async () => {
    const error = await rejectionOf(
      linkInjectedWallet({
        provider: fakeProvider(),
        address: WALLET,
        api: fakeApi(async () => {
          throw new WalletApiError(
            400,
            "challenge expired or already used, request a new one",
          );
        }),
      }),
    );

    expect(error.kind).toBe("expired");
  });

  it("reports a network failure", async () => {
    const error = await rejectionOf(
      linkInjectedWallet({
        provider: fakeProvider(),
        address: WALLET,
        api: fakeApi(async () => {
          throw new TypeError("Failed to fetch");
        }),
      }),
    );

    expect(error.kind).toBe("network");
  });

  it("links the active account when no address is given", async () => {
    const api = fakeApi();

    await linkInjectedWallet({
      provider: fakeProvider({ accounts: [OTHER_WALLET] }),
      api,
    });

    expect(api.requestChallenge).toHaveBeenCalledWith(OTHER_WALLET);
    expect(api.link).toHaveBeenCalledWith(
      expect.objectContaining({ address: OTHER_WALLET }),
    );
  });

  it("reports a wallet that exposes no account", async () => {
    const error = await rejectionOf(
      linkInjectedWallet({
        provider: fakeProvider({ accounts: [] }),
        api: fakeApi(),
      }),
    );

    expect(error.kind).toBe("no-wallet");
  });

  it("reports a browser without a wallet", async () => {
    const error = await rejectionOf(
      linkInjectedWallet({
        provider: undefined,
        address: WALLET,
        api: fakeApi(),
      }),
    );

    expect(error.kind).toBe("no-wallet");
  });
});

describe("notifyOpener", () => {
  it("posts the link to an allowed opener origin", () => {
    const opener = { postMessage: vi.fn() };

    const hasNotified = notifyOpener({
      opener,
      origin: TRADER_ORIGIN,
      allowedOrigins: [TRADER_ORIGIN],
      message: walletLinkedMessage(LINK),
    });

    expect(hasNotified).toBe(true);
    expect(opener.postMessage).toHaveBeenCalledWith(
      {
        type: WALLET_LINKED_MESSAGE_TYPE,
        walletAddress: LINK.wallet_address,
        userId: LINK.user_id,
        username: LINK.username,
      },
      TRADER_ORIGIN,
    );
  });

  it("ignores an origin outside the allowlist", () => {
    const opener = { postMessage: vi.fn() };

    const hasNotified = notifyOpener({
      opener,
      origin: "https://evil.example.com",
      allowedOrigins: [TRADER_ORIGIN],
      message: walletLinkedMessage(LINK),
    });

    expect(hasNotified).toBe(false);
    expect(opener.postMessage).not.toHaveBeenCalled();
  });

  it("does nothing when the page was not opened as a popup", () => {
    const hasNotified = notifyOpener({
      opener: null,
      origin: TRADER_ORIGIN,
      allowedOrigins: [TRADER_ORIGIN],
      message: walletLinkedMessage(LINK),
    });

    expect(hasNotified).toBe(false);
  });
});

describe("walletUnlinkedMessage", () => {
  it("carries the unlinked wallet in lowercase", () => {
    expect(walletUnlinkedMessage(WALLET)).toEqual({
      type: WALLET_UNLINKED_MESSAGE_TYPE,
      walletAddress: WALLET.toLowerCase(),
    });
  });
});

describe("notifyOpener with an unlink message", () => {
  it("posts the unlink to an allowed opener origin", () => {
    const opener = { postMessage: vi.fn() };
    const message = walletUnlinkedMessage(WALLET);

    notifyOpener({
      opener,
      origin: TRADER_ORIGIN,
      allowedOrigins: [TRADER_ORIGIN],
      message,
    });

    expect(opener.postMessage).toHaveBeenCalledWith(message, TRADER_ORIGIN);
  });

  it("does not post the unlink to an origin outside the allowlist", () => {
    const opener = { postMessage: vi.fn() };

    const hasNotified = notifyOpener({
      opener,
      origin: "https://evil.example.com",
      allowedOrigins: [TRADER_ORIGIN],
      message: walletUnlinkedMessage(WALLET),
    });

    expect(hasNotified).toBe(false);
    expect(opener.postMessage).not.toHaveBeenCalled();
  });
});

describe("parseWalletPageRequest", () => {
  it("links the wallet's active account when the query has no address", () => {
    expect(parseWalletPageRequest({})).toEqual({ mode: "link" });
  });

  it("links the requested address", () => {
    expect(parseWalletPageRequest({ address: WALLET })).toEqual({
      mode: "link",
      address: WALLET,
    });
  });

  it("unlinks the requested address with action=unlink", () => {
    expect(
      parseWalletPageRequest({ address: WALLET, action: "unlink" }),
    ).toEqual({ mode: "unlink", address: WALLET });
  });

  it("rejects an unlink request without an address", () => {
    expect(parseWalletPageRequest({ action: "unlink" })).toEqual({
      mode: "invalid",
    });
  });

  it("rejects a malformed address", () => {
    expect(parseWalletPageRequest({ address: "0x123" })).toEqual({
      mode: "invalid",
    });
  });
});

describe("parseReturnPath", () => {
  it("returns to the in-app path the user came from", () => {
    expect(parseReturnPath("/predictions?tab=open")).toBe(
      "/predictions?tab=open",
    );
  });

  it("falls back to the profile settings without a path", () => {
    expect(parseReturnPath(undefined)).toBe("/profile/profile-settings");
  });

  it.each([
    "https://evil.example.com",
    "//evil.example.com",
    "/\\evil.example.com",
  ])("never leaves the app for %s", (returnTo) => {
    expect(parseReturnPath(returnTo)).toBe("/profile/profile-settings");
  });
});

describe("matchLinkedWallet", () => {
  it("finds no wallet when the account has none", () => {
    expect(matchLinkedWallet(null, WALLET)).toBe("none");
  });

  it("matches the linked wallet whatever its letter case", () => {
    expect(matchLinkedWallet(LINK, WALLET)).toBe("same");
  });

  it("tells apart another linked wallet", () => {
    expect(matchLinkedWallet(LINK, OTHER_WALLET)).toBe("other");
  });
});

describe("parseAllowedOrigins", () => {
  it("splits, trims and drops trailing slashes and empty entries", () => {
    expect(
      parseAllowedOrigins(
        " https://trader.example.com/ ,,http://localhost:5173",
      ),
    ).toEqual(["https://trader.example.com", "http://localhost:5173"]);
  });

  it("returns no origin when the variable is unset", () => {
    expect(parseAllowedOrigins(undefined)).toEqual([]);
  });
});
