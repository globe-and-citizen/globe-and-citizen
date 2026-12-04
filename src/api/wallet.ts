import {
  WalletApiError,
  type WalletChallenge,
  type WalletLink,
  type WalletProof,
} from "@/models/Wallet";
import { fetchWithAuth } from "./auth";
import { API_BASE_URL, MY_WALLET_URL } from "./constants";

export function requestWalletChallenge(
  address: string,
): Promise<WalletChallenge> {
  return postWalletJson(`${API_BASE_URL}${MY_WALLET_URL}/nonce`, { address });
}

export function linkWallet(proof: WalletProof): Promise<WalletLink> {
  return postWalletJson(`${API_BASE_URL}${MY_WALLET_URL}`, proof);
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
    throw new WalletApiError(
      response.status,
      payload.error ?? response.statusText,
    );
  }

  return payload.data as T;
}
