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
export const WALLET_UNLINKED_MESSAGE_TYPE = "gnc:wallet-unlinked";

export type WalletLinkedMessage = {
  type: typeof WALLET_LINKED_MESSAGE_TYPE;
  walletAddress: string;
  userId: number;
  username: string;
};

export type WalletUnlinkedMessage = {
  type: typeof WALLET_UNLINKED_MESSAGE_TYPE;
  walletAddress: string;
};

/** A message posted to the window that opened the page (Trader_GNC). */
export type WalletOpenerMessage = WalletLinkedMessage | WalletUnlinkedMessage;

/** How an account's linked wallet compares with a requested address. */
export type LinkedWalletMatch = "none" | "same" | "other";

/** What the `/link-wallet` page was asked to do, from its query. */
export type WalletPageRequest =
  | { mode: "link"; address?: string }
  | { mode: "unlink"; address: string }
  | { mode: "invalid" };

export const NETWORK_ERROR_MESSAGE =
  "We could not reach Globe & Citizen. Check your connection and try again.";

const WALLET_ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;
const USER_REJECTED_REQUEST_CODE = 4001;
const HTTP_CONFLICT = 409;
const EXPIRED_CHALLENGE_PATTERN = /expired|already used/i;
const UNLINK_ACTION = "unlink";

/**
 * Reads the page query: `action=unlink` asks to unlink `address`;
 * otherwise the page links `address`, or the wallet's active account
 * when no address is given.
 */
export function parseWalletPageRequest({
  address,
  action,
}: {
  address?: unknown;
  action?: unknown;
}): WalletPageRequest {
  const isUnlink = action === UNLINK_ACTION;
  if (address === undefined && !isUnlink) return { mode: "link" };
  if (!isWalletAddress(address)) return { mode: "invalid" };
  return { mode: isUnlink ? "unlink" : "link", address };
}

export function isWalletAddress(value: unknown): value is string {
  return typeof value === "string" && WALLET_ADDRESS_PATTERN.test(value);
}

export function isSameAddress(first: string, second: string): boolean {
  return first.toLowerCase() === second.toLowerCase();
}

export const PROFILE_SETTINGS_PATH = "/profile/profile-settings";

/** An in-app path: one leading slash, never `//` or `/\`, which browsers read as another host. */
const IN_APP_PATH_PATTERN = /^\/(?![/\\])/;

/**
 * Where the page sends the user once the wallet is linked or unlinked:
 * the in-app path they came from, or their profile settings.
 */
export function parseReturnPath(returnTo: unknown): string {
  const isInAppPath =
    typeof returnTo === "string" && IN_APP_PATH_PATTERN.test(returnTo);
  return isInAppPath ? returnTo : PROFILE_SETTINGS_PATH;
}

/** Shortens a wallet address to `0x1234…abcd` for display. */
export function shortenAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function matchLinkedWallet(
  linkedWallet: WalletLink | null,
  address: string,
): LinkedWalletMatch {
  if (!linkedWallet) return "none";
  return isSameAddress(linkedWallet.wallet_address, address) ? "same" : "other";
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

/** A user-facing message for a failed wallet API call. */
export function describeWalletApiError(error: unknown): string {
  if (error instanceof WalletApiError) {
    return `Globe & Citizen refused the request (${error.message}). Try again.`;
  }
  return NETWORK_ERROR_MESSAGE;
}

export function walletLinkedMessage(link: WalletLink): WalletLinkedMessage {
  return {
    type: WALLET_LINKED_MESSAGE_TYPE,
    walletAddress: link.wallet_address,
    userId: link.user_id,
    username: link.username,
  };
}

export function walletUnlinkedMessage(address: string): WalletUnlinkedMessage {
  return {
    type: WALLET_UNLINKED_MESSAGE_TYPE,
    walletAddress: address.toLowerCase(),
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
