export type WalletChallenge = {
  nonce: string;
  message: string;
  issued_at: string;
  expires_at: string;
};

export type WalletProof = {
  address: string;
  message: string;
  signature: string;
};

export type WalletLink = {
  user_id: number;
  username: string;
  display_name: string;
  wallet_address: string;
  linked_at: string;
};

export class WalletApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "WalletApiError";
    this.status = status;
  }
}
