import {
  WalletApiError,
  type WalletChallenge,
  type WalletLink,
  type WalletProof,
} from "@/models/Wallet";
import { fetchWithAuth, interceptorFetch } from "./auth";
import { API_BASE_URL, MY_WALLET_URL, USERS_BY_ID_URL } from "./constants";

const HTTP_NOT_FOUND = 404;

export function requestWalletChallenge(
  address: string,
): Promise<WalletChallenge> {
  return postWalletJson(`${API_BASE_URL}${MY_WALLET_URL}/nonce`, { address });
}

export function linkWallet(proof: WalletProof): Promise<WalletLink> {
  return postWalletJson(`${API_BASE_URL}${MY_WALLET_URL}`, proof);
}

export async function unlinkWallet(): Promise<void> {
  const response = await fetchWithAuth(`${API_BASE_URL}${MY_WALLET_URL}`, {
    method: "DELETE",
  });
  await readWalletData(response);
}

/** The wallet linked to a G&C account, or `null` when it has none. */
export async function getUserWallet(userId: number): Promise<WalletLink | null> {
  const response = await interceptorFetch(
    `${API_BASE_URL}${USERS_BY_ID_URL}/${userId}/wallet`,
  );
  if (response.status === HTTP_NOT_FOUND) return null;
  return readWalletData(response);
}

async function postWalletJson<T>(url: string, body: object): Promise<T> {
  const response = await fetchWithAuth(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return readWalletData(response);
}

async function readWalletData<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new WalletApiError(response.status, errorMessage(payload, response));
  }

  return payload.data as T;
}

/**
 * The API's reason for a failed call. Error helpers send it as `error`; the
 * auth middleware sends its 401 reasons (such as "Invalid or expired token")
 * as a string `data`.
 */
function errorMessage(
  payload: { error?: string; data?: unknown },
  response: Response,
): string {
  if (payload.error) return payload.error;
  if (typeof payload.data === "string") return payload.data;
  return response.statusText;
}
