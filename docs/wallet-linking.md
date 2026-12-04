# Wallet Linking

## Summary

A signed-in Globe & Citizen journalist can link the Ethereum wallet they trade with on Polymarket to their G&C account, and unlink it. They do it either from the **Trading wallet** section of their profile settings, or from Trader_GNC, which opens the `/link-wallet` page in a popup. To link, the journalist signs a message with their wallet; in a popup, the page tells Trader_GNC the result through `postMessage`.

## Changes

- Added the protected `/link-wallet` page (`src/views/LinkWalletView.vue`), shown without the site header so it fits a popup. It links a wallet, or unlinks one with `action=unlink` (`src/components/wallet/LinkWalletPanel.vue`, `UnlinkWalletPanel.vue`).
- Added the **Trading wallet** section to the profile settings (`/profile/profile-settings`, `src/components/wallet/TradingWalletSection.vue`).
- Added the wallet API calls (`src/api/wallet.ts`) and queries (`src/queries/wallet.queries.ts`) for `POST /v1/users/me/wallet/nonce`, `POST /v1/users/me/wallet`, `DELETE /v1/users/me/wallet` and `GET /v1/users/by-id/{userID}/wallet`, served by globe-and-citizen/globe-and-citizen-be#64.
- Added the linking flow and the opener notification (`src/utils/walletLink.ts`), with Vitest coverage (`npm test`).
- Protected routes now remember the requested page, so after sign-in (local or Layer8) the user comes back to it with its query parameters.
- Added the `VITE_WALLET_LINK_ALLOWED_ORIGINS` variable to `.env.dev` and the Cloud Build configs.

## Design Decisions

- The page talks to the injected wallet through the raw EIP-1193 API (`window.ethereum`): no wallet library is loaded.
- When Trader_GNC passes an `address`, the wallet must be connected to that exact address. Any other active account is refused before a challenge is requested. Without an `address`, the page links the wallet's active account.
- The page signs the server's `message` byte for byte with `personal_sign` (UTF-8, hex-encoded) and never rebuilds it.
- A result is posted only to `window.opener`, and only when the `origin` parameter is in `VITE_WALLET_LINK_ALLOWED_ORIGINS`. Otherwise nothing is posted and the page shows its success message. Linking and unlinking share this rule.
- The page never closes its own window (`window.close()`): the app that opened the popup closes it once it gets the message, so nothing but that popup can close.
- Unlinking needs no signature: the signed-in G&C account removes its own link. Before offering it, the page checks that the account's linked wallet is the requested `address`, so a stale Trader_GNC session cannot remove another wallet.

## Usage

### From the profile

The **Trading wallet** section of `/profile/profile-settings` is shown only to the signed-in owner of the account.

- With a linked wallet, it shows the shortened address (`0x1234…abcd`, never the full address), the date it was linked and an **Unlink** button. Unlinking asks for confirmation, calls `DELETE /v1/users/me/wallet` and refreshes the section.
- Without a wallet, **Link a wallet** opens `/link-wallet?returnTo=/profile/profile-settings`. The page links the wallet's active account and, on success, goes back to `returnTo` with a confirmation toast.

### From Trader_GNC

Open the page, ideally with `window.open`:

```text
/link-wallet?address=0x<wallet>&origin=<opener origin>
/link-wallet?address=0x<wallet>&origin=<opener origin>&action=unlink
```

| Parameter  | Required             | Meaning                                                                                                                                      |
| ---------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `address`  | with `action=unlink` | Wallet to link or unlink, `0x` followed by 40 hex characters, any case. Without it, the page links the wallet's active account.              |
| `origin`   | for the popup reply  | Origin of the opening app, such as `http://localhost:5173`. Must be listed in `VITE_WALLET_LINK_ALLOWED_ORIGINS`.                            |
| `action`   | no                   | `unlink` to unlink `address`. Any other value, or none, links.                                                                               |
| `returnTo` | no                   | Outside a popup, the in-app path to go back to once done (`/` then not `/` or `\`). Anything else falls back to `/profile/profile-settings`. |

When the user is not signed in, the page sends them to `/sign-in` and back.

#### Linking

The user presses **Link this wallet**; the page connects the wallet (`eth_requestAccounts`), requests the challenge, asks the wallet to sign it and sends the signature. On success, if the page has an opener and an allowed `origin`, it posts this message, and the opening app closes the popup, so the user is back where they were in it:

```ts
window.opener.postMessage(
  {
    type: "gnc:wallet-linked",
    walletAddress: "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266", // lowercase
    userId: 42, // G&C user id, as in GET /v1/posts/authors
    username: "jdoe",
  },
  origin,
);
```

#### Unlinking

The page shows the signed-in account and `address`, then reads the account's wallet with `GET /v1/users/by-id/{userID}/wallet`:

- Linked to `address` (any case): the user presses **Unlink this wallet**, which calls `DELETE /v1/users/me/wallet`.
- Linked to another wallet: the page says so and offers nothing; no message is posted.
- No wallet (`404`): the page says the wallet is already unlinked and posts the message below anyway.

After a successful unlink, or when the wallet was already unlinked, the page posts this message once, if it has an opener and an allowed `origin`, and the opening app closes the popup:

```ts
window.opener.postMessage(
  {
    type: "gnc:wallet-unlinked",
    walletAddress: "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266", // lowercase
  },
  origin,
);
```

Trader_GNC must check `event.origin` against the G&C front's origin and `event.data.type` before trusting either message. The state can be confirmed with the public `GET /v1/users/by-wallet/{address}` (`404` once unlinked). No message is sent on failure: the popup stays open with the error, and closing it means the user gave up.

#### States

The page shows a clear message for each linking state:

| State          | Cause                                                                        |
| -------------- | ---------------------------------------------------------------------------- |
| Waiting        | The page waits for the wallet (`Check your wallet…`).                        |
| Linked         | The backend accepted the signature.                                          |
| No wallet      | No `window.ethereum` in the browser, or the wallet exposes no account.       |
| Wrong account  | The wallet's active account is not `address`.                                |
| Declined       | The user rejected the connection or the signature (EIP-1193 code `4001`).    |
| Wallet error   | The wallet returned another error.                                           |
| Already linked | `409`: the wallet belongs to another G&C account.                            |
| Expired        | The 10-minute challenge expired or was already used.                         |
| Refused        | Another `400`, such as a signature from another wallet.                      |
| Network error  | The API could not be reached.                                                |
| Invalid link   | `address` is malformed, or missing with `action=unlink`: no button is shown. |

And for each unlinking state:

| State            | Cause                                                        |
| ---------------- | ------------------------------------------------------------ |
| Checking         | The page reads the account's wallet.                         |
| Ready            | The account's wallet is `address`: **Unlink this wallet**.   |
| Unlinked         | `DELETE /v1/users/me/wallet` succeeded.                      |
| Already unlinked | The account has no wallet.                                   |
| Other wallet     | The account is linked to another wallet: nothing is offered. |
| Refused          | The API answered with an error status.                       |
| Network error    | The API could not be reached.                                |

Configuration: set `VITE_WALLET_LINK_ALLOWED_ORIGINS` to the comma-separated Trader_GNC origins (production, development, `http://localhost:5173`) at build time. In Cloud Build, set the `_VITE_WALLET_LINK_ALLOWED_ORIGINS` substitution on the trigger; it defaults to empty, which disables the popup reply.

## Limitations

- Only browser-injected wallets (MetaMask and similar) are supported; WalletConnect and mobile deep links are not.
- Only externally owned accounts can sign. Polymarket proxy wallets (EIP-1271) cannot be linked directly.
- An account has a single wallet: linking a new one replaces the previous one.

## Future Improvements

- Support WalletConnect for journalists without a browser wallet.
