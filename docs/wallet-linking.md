# Wallet Linking

## Summary

A signed-in Globe & Citizen journalist can link the Ethereum wallet they trade with on Polymarket to their G&C account, and unlink it. They do it either from the **Trading wallet** section of their profile settings, or from Trader_GNC, which sends them to the `/link-wallet` page in the same tab. To link, the journalist signs a message with their wallet. Once done, the page sends them back where they came from; Trader_GNC reads the result from a `gncWallet` parameter in its URL.

## Changes

- Added the protected `/link-wallet` page (`src/views/LinkWalletView.vue`), shown without the site header. It links a wallet, or unlinks one with `action=unlink` (`src/components/wallet/LinkWalletPanel.vue`, `UnlinkWalletPanel.vue`).
- Added the **Trading wallet** section to the profile settings (`/profile/profile-settings`, `src/components/wallet/TradingWalletSection.vue`).
- Added the wallet API calls (`src/api/wallet.ts`) and queries (`src/queries/wallet.queries.ts`) for `POST /v1/users/me/wallet/nonce`, `POST /v1/users/me/wallet`, `DELETE /v1/users/me/wallet` and `GET /v1/users/by-id/{userID}/wallet`, served by globe-and-citizen/globe-and-citizen-be#64.
- Added the linking flow and the return to the sending app (`src/utils/walletLink.ts`), with Vitest coverage (`npm test`).
- Protected routes now remember the requested page, so after sign-in (local or Layer8) the user comes back to it with its query parameters.
- Added the `VITE_WALLET_LINK_ALLOWED_ORIGINS` variable to `.env.dev` and the Cloud Build configs.

## Design Decisions

- The page talks to the injected wallet through the raw EIP-1193 API (`window.ethereum`): no wallet library is loaded.
- When Trader_GNC passes an `address`, the wallet must be connected to that exact address. Any other active account is refused before a challenge is requested. Without an `address`, the page links the wallet's active account.
- The page signs the server's `message` byte for byte with `personal_sign` (UTF-8, hex-encoded) and never rebuilds it.
- Trader_GNC sends the user to the page in the same tab and gets them back through `returnTo`, rather than opening a popup: closing that popup once done closed the whole browser on a user's machine, for a reason not reproduced. The page never opens or closes a window.
- The page leaves the app only for a `returnTo` URL whose origin is in `VITE_WALLET_LINK_ALLOWED_ORIGINS`, so a crafted link cannot send a G&C user to another site. Linking and unlinking share this rule.
- The result travels in the return URL (`gncWallet=linked` or `gncWallet=unlinked`) and is only a hint: Trader_GNC confirms it with the public wallet API.
- Unlinking needs no signature: the signed-in G&C account removes its own link. Before offering it, the page checks that the account's linked wallet is the requested `address`, so a stale Trader_GNC session cannot remove another wallet.

## Usage

### From the profile

The **Trading wallet** section of `/profile/profile-settings` is shown only to the signed-in owner of the account.

- With a linked wallet, it shows the shortened address (`0x1234…abcd`, never the full address), the date it was linked and an **Unlink** button. Unlinking asks for confirmation, calls `DELETE /v1/users/me/wallet` and refreshes the section.
- Without a wallet, **Link a wallet** opens `/link-wallet?returnTo=/profile/profile-settings`. The page links the wallet's active account and, on success, goes back to `returnTo` with a confirmation toast.

### From Trader_GNC

Navigate the same tab to the page, with the encoded absolute URL to come back to:

```text
/link-wallet?address=0x<wallet>&returnTo=<encoded Trader_GNC URL>
/link-wallet?address=0x<wallet>&returnTo=<encoded Trader_GNC URL>&action=unlink
```

| Parameter  | Required             | Meaning                                                                                                                                                                                                                                                               |
| ---------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `address`  | with `action=unlink` | Wallet to link or unlink, `0x` followed by 40 hex characters, any case. Without it, the page links the wallet's active account.                                                                                                                                       |
| `action`   | no                   | `unlink` to unlink `address`. Any other value, or none, links.                                                                                                                                                                                                        |
| `returnTo` | no                   | Where to send the user back: an absolute `http(s)` URL whose origin is listed in `VITE_WALLET_LINK_ALLOWED_ORIGINS`, such as `http://localhost:5173/portfolio`, or an in-app path (`/` then not `/` or `\`). Anything else falls back to `/profile/profile-settings`. |

The former `origin` parameter is ignored. When the user is not signed in, the page sends them to `/sign-in` and back to the same URL, `returnTo` included.

#### Coming back

Once the wallet is linked, unlinked or found already unlinked, the page sends the user to `returnTo`:

- **Allowed app URL**: the page adds `gncWallet=linked` or `gncWallet=unlinked` to the URL's query, keeping its other parameters and its hash, and navigates there (`window.location.assign`). For example, `http://localhost:5173/portfolio?tab=open#top` becomes `http://localhost:5173/portfolio?tab=open&gncWallet=linked#top`.
- **In-app path** (or the fallback): the page replaces itself with that path and shows a confirmation toast.

Trader_GNC should treat `gncWallet` as a hint, confirm the state with the public `GET /v1/users/by-wallet/{address}` (`404` once unlinked), and remove the parameter from its URL. On failure the page stays open with the error.

**Cancel**, shown under the link and unlink panels and with an invalid link, goes back to the same `returnTo` target without `gncWallet`: the user gave up and nothing changed.

#### Linking

The user presses **Link this wallet**; the page connects the wallet (`eth_requestAccounts`), requests the challenge, asks the wallet to sign it and sends the signature. On success, it sends the user back with `gncWallet=linked`.

#### Unlinking

The page shows the signed-in account and `address`, then reads the account's wallet with `GET /v1/users/by-id/{userID}/wallet`:

- Linked to `address` (any case): the user presses **Unlink this wallet**, which calls `DELETE /v1/users/me/wallet`.
- Linked to another wallet: the page says so and offers nothing but **Cancel**.
- No wallet (`404`): the page says the wallet is already unlinked and sends the user back anyway.

After a successful unlink, or when the wallet was already unlinked, the page sends the user back once with `gncWallet=unlinked`.

#### States

The page shows a clear message for each linking state:

| State          | Cause                                                                              |
| -------------- | ---------------------------------------------------------------------------------- |
| Waiting        | The page waits for the wallet (`Check your wallet…`).                              |
| Linked         | The backend accepted the signature.                                                |
| No wallet      | No `window.ethereum` in the browser, or the wallet exposes no account.             |
| Wrong account  | The wallet's active account is not `address`.                                      |
| Declined       | The user rejected the connection or the signature (EIP-1193 code `4001`).          |
| Wallet error   | The wallet returned another error.                                                 |
| Already linked | `409`: the wallet belongs to another G&C account.                                  |
| Expired        | The 10-minute challenge expired or was already used.                               |
| Refused        | Another `400`, such as a signature from another wallet.                            |
| Network error  | The API could not be reached.                                                      |
| Invalid link   | `address` is malformed, or missing with `action=unlink`: only **Cancel** is shown. |

And for each unlinking state:

| State            | Cause                                                      |
| ---------------- | ---------------------------------------------------------- |
| Checking         | The page reads the account's wallet.                       |
| Ready            | The account's wallet is `address`: **Unlink this wallet**. |
| Unlinked         | `DELETE /v1/users/me/wallet` succeeded.                    |
| Already unlinked | The account has no wallet.                                 |
| Other wallet     | The account is linked to another wallet: only **Cancel**.  |
| Refused          | The API answered with an error status.                     |
| Network error    | The API could not be reached.                              |

Configuration: set `VITE_WALLET_LINK_ALLOWED_ORIGINS` to the comma-separated Trader_GNC origins (production, development, `http://localhost:5173`) at build time; these are the only sites the page sends users back to. In Cloud Build, set the `_VITE_WALLET_LINK_ALLOWED_ORIGINS` substitution on the trigger; it defaults to empty, which sends every user back to `/profile/profile-settings` instead of Trader_GNC.

## Limitations

- Only browser-injected wallets (MetaMask and similar) are supported; WalletConnect and mobile deep links are not.
- Only externally owned accounts can sign. Polymarket proxy wallets (EIP-1271) cannot be linked directly.
- An account has a single wallet: linking a new one replaces the previous one.

## Future Improvements

- Support WalletConnect for journalists without a browser wallet.
