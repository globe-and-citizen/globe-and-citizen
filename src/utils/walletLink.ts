import {
  WalletApiError,
  type WalletChallenge,
  type WalletLink,
  type WalletProof,
} from "@/models/Wallet";

/** The injected wallet API (`window.ethereum`), as defined by EIP-1193. */
export type Eip1193Provider = {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
};

export type WalletLinkApi = {
  requestChallenge(address: string): Promise<WalletChallenge>;
  link(proof: WalletProof): Promise<WalletLink>;
};

export type WalletLinkErrorKind =
  | "no-wallet"
  | "wrong-account"
  | "rejected"
  | "wallet-error"
  | "already-linked"
  | "expired"
  | "refused"
  | "network";

export class WalletLinkError extends Error {
  readonly kind: WalletLinkErrorKind;

  constructor(kind: WalletLinkErrorKind, message: string = kind) {
    super(message);
    this.name = "WalletLinkError";
    this.kind = kind;
  }
}

export const WALLET_LINKED_MESSAGE_TYPE = "gnc:wallet-linked";

export type WalletLinkedMessage = {
  type: typeof WALLET_LINKED_MESSAGE_TYPE;
  walletAddress: string;
  userId: number;
  username: string;
};

/** A message posted to the window that opened the page (Trader_GNC). */
export type WalletOpenerMessage = WalletLinkedMessage;

/** What the `/link-wallet` page was asked to do, from its query. */
export type WalletPageRequest =
  | { mode: "link"; address?: string }
  | { mode: "invalid" };

export const NETWORK_ERROR_MESSAGE =
  "We could not reach Globe & Citizen. Check your connection and try again.";

const WALLET_ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;
const USER_REJECTED_REQUEST_CODE = 4001;
const HTTP_CONFLICT = 409;
const EXPIRED_CHALLENGE_PATTERN = /expired|already used/i;

/**
 * Reads the page query: the page links `address`, or the wallet's
 * active account when no address is given.
 */
export function parseWalletPageRequest({
  address,
}: {
  address?: unknown;
}): WalletPageRequest {
  if (address === undefined) return { mode: "link" };
  if (!isWalletAddress(address)) return { mode: "invalid" };
  return { mode: "link", address };
}

export function isWalletAddress(value: unknown): value is string {
  return typeof value === "string" && WALLET_ADDRESS_PATTERN.test(value);
}

export function isSameAddress(first: string, second: string): boolean {
  return first.toLowerCase() === second.toLowerCase();
}

/**
 * Proves to the backend that the injected wallet controls its active
 * account: connects the wallet, signs the server's challenge with
 * `personal_sign` and sends the signature. When `address` is given, the
 * active account must be that address. Every failure is a
 * {@link WalletLinkError}.
 */
export async function linkInjectedWallet({
  provider,
  address,
  api,
}: {
  provider: Eip1193Provider | undefined;
  address?: string;
  api: WalletLinkApi;
}): Promise<WalletLink> {
  if (!provider) throw new WalletLinkError("no-wallet");

  const activeAccount = await connectAccount(provider);
  if (!activeAccount) throw new WalletLinkError("no-wallet");
  if (address && !isSameAddress(activeAccount, address)) {
    throw new WalletLinkError("wrong-account", activeAccount);
  }

  const challenge = await callApi(() => api.requestChallenge(activeAccount));
  const signature = await signMessage(
    provider,
    activeAccount,
    challenge.message,
  );
  return callApi(() =>
    api.link({ address: activeAccount, message: challenge.message, signature }),
  );
}

async function connectAccount(
  provider: Eip1193Provider,
): Promise<string | undefined> {
  const accounts = await callWallet(() =>
    provider.request({ method: "eth_requestAccounts" }),
  );
  return Array.isArray(accounts) ? accounts[0] : undefined;
}

async function signMessage(
  provider: Eip1193Provider,
  address: string,
  message: string,
): Promise<string> {
  const signature = await callWallet(() =>
    provider.request({
      method: "personal_sign",
      params: [toHexUtf8(message), address],
    }),
  );
  return String(signature);
}

function toHexUtf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return `0x${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

async function rethrowAs<T>(
  request: () => Promise<T>,
  toLinkError: (error: unknown) => WalletLinkError,
): Promise<T> {
  try {
    return await request();
  } catch (error) {
    throw toLinkError(error);
  }
}

function callWallet<T>(request: () => Promise<T>): Promise<T> {
  return rethrowAs(request, toWalletError);
}

function callApi<T>(request: () => Promise<T>): Promise<T> {
  return rethrowAs(request, toApiError);
}

function toWalletError(error: unknown): WalletLinkError {
  const { code, message } = (error ?? {}) as {
    code?: number;
    message?: string;
  };
  if (code === USER_REJECTED_REQUEST_CODE) {
    return new WalletLinkError("rejected");
  }
  return new WalletLinkError("wallet-error", message ?? String(error));
}

function toApiError(error: unknown): WalletLinkError {
  if (!(error instanceof WalletApiError)) {
    return new WalletLinkError("network", String(error));
  }
  if (error.status === HTTP_CONFLICT) {
    return new WalletLinkError("already-linked", error.message);
  }
  if (EXPIRED_CHALLENGE_PATTERN.test(error.message)) {
    return new WalletLinkError("expired", error.message);
  }
  return new WalletLinkError("refused", error.message);
}

export function walletLinkedMessage(link: WalletLink): WalletLinkedMessage {
  return {
    type: WALLET_LINKED_MESSAGE_TYPE,
    walletAddress: link.wallet_address,
    userId: link.user_id,
    username: link.username,
  };
}

/**
 * Posts `message` to the window that opened this page (Trader_GNC), only
 * when the given `origin` is allowlisted, and returns whether it did.
 */
export function notifyOpener({
  opener,
  origin,
  allowedOrigins,
  message,
}: {
  opener: Pick<Window, "postMessage"> | null | undefined;
  origin: string | undefined;
  allowedOrigins: readonly string[];
  message: WalletOpenerMessage;
}): boolean {
  if (!opener || !origin || !allowedOrigins.includes(origin)) return false;

  opener.postMessage(message, origin);
  return true;
}

/** Parses a comma-separated list of origins, such as an env variable. */
export function parseAllowedOrigins(list: string = ""): string[] {
  return list
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}
