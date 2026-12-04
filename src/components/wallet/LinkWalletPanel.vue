<template>
  <div>
    <p class="mb-4 text-sm text-black-100 sm:text-base">
      Sign a message with your wallet to prove you own it. This costs no gas
      and sends no transaction.
    </p>

    <WalletAccountDetails :wallet-address="link?.wallet_address ?? address" />

    <div
      v-if="isSuccess"
      class="grid gap-2 text-sm text-green-700"
      role="status"
      data-test="success"
    >
      <p>This wallet is now linked to your Globe &amp; Citizen account.</p>
      <WalletPageExit :is-popup="isPopup" />
    </div>

    <template v-else>
      <button
        type="button"
        class="w-full rounded bg-black py-3 text-base font-bold text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="isPending"
        @click="startLink()"
      >
        {{ isPending ? "Check your wallet…" : "Link this wallet" }}
      </button>
      <p
        v-if="errorMessage"
        class="mt-3 text-sm text-red-600"
        role="alert"
        data-test="error"
      >
        {{ errorMessage }}
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useMutation } from "@tanstack/vue-query";
import { linkWallet, requestWalletChallenge } from "@/api/wallet";
import type { WalletLink } from "@/models/Wallet";
import { useRefreshUserWallet } from "@/queries/wallet.queries";
import {
  type Eip1193Provider,
  NETWORK_ERROR_MESSAGE,
  WalletLinkError,
  type WalletLinkErrorKind,
  linkInjectedWallet,
} from "@/utils/walletLink";
import WalletAccountDetails from "./WalletAccountDetails.vue";
import WalletPageExit from "./WalletPageExit.vue";

const props = defineProps<{ address?: string; isPopup: boolean }>();
const emit = defineEmits<{ linked: [link: WalletLink] }>();

const refreshUserWallet = useRefreshUserWallet();

const {
  mutate: startLink,
  data: link,
  isPending,
  isSuccess,
  error,
} = useMutation({
  mutationFn: () =>
    linkInjectedWallet({
      provider: injectedProvider(),
      address: props.address,
      api: { requestChallenge: requestWalletChallenge, link: linkWallet },
    }),
  onSuccess: (newLink) => {
    refreshUserWallet(newLink.user_id);
    emit("linked", newLink);
  },
});

const errorMessage = computed(() => {
  if (!error.value) return "";
  if (!(error.value instanceof WalletLinkError)) return NETWORK_ERROR_MESSAGE;
  return ERROR_MESSAGES[error.value.kind](error.value.message);
});

const ERROR_MESSAGES: Record<WalletLinkErrorKind, (detail: string) => string> =
  {
    "no-wallet": () =>
      "No Ethereum wallet was found in this browser. Install or unlock a wallet such as MetaMask, then try again.",
    "wrong-account": (activeAccount) =>
      `Your wallet is using ${activeAccount}. Switch to ${props.address} in your wallet, then try again.`,
    rejected: () =>
      "You declined the request in your wallet. Nothing was linked.",
    "wallet-error": (detail) =>
      `Your wallet could not complete the request (${detail}). Try again.`,
    "already-linked": () =>
      "This wallet is already linked to another Globe & Citizen account. Unlink it from that account first.",
    expired: () =>
      "The signing request expired before it was sent. Try again to get a new one.",
    refused: (detail) =>
      `We could not verify the signature (${detail}). Try again.`,
    network: () => NETWORK_ERROR_MESSAGE,
  };

function injectedProvider(): Eip1193Provider | undefined {
  return (window as Window & { ethereum?: Eip1193Provider }).ethereum;
}
</script>
