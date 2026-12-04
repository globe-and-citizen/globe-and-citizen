<template>
  <main class="flex min-h-screen items-center justify-center bg-white p-4">
    <section
      class="w-full max-w-[482px] rounded border border-gray-200 p-6 font-lato"
    >
      <component :is="logo" class="mb-6" />
      <h1 class="mb-2 text-xl font-bold text-secondary-black sm:text-2xl">
        {{
          request.mode === "unlink" ? "Unlink your wallet" : "Link your wallet"
        }}
      </h1>

      <p
        v-if="request.mode === 'invalid'"
        class="text-sm text-red-600"
        role="alert"
      >
        This link has no valid wallet address. Start again from the app that
        sent you here.
      </p>

      <template v-else-if="user">
        <UnlinkWalletPanel
          v-if="request.mode === 'unlink'"
          :address="request.address"
          :user-id="user.id"
          @unlinked="onUnlinked"
        />
        <LinkWalletPanel v-else :address="request.address" @linked="onLinked" />
      </template>
    </section>
  </main>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { toast } from "vue3-toastify";
import logo from "@/assets/logo.svg";
import LinkWalletPanel from "@/components/wallet/LinkWalletPanel.vue";
import UnlinkWalletPanel from "@/components/wallet/UnlinkWalletPanel.vue";
import type { WalletLink } from "@/models/Wallet";
import { useAuthStore } from "@/store/authStore";
import {
  type WalletOpenerMessage,
  notifyOpener,
  parseAllowedOrigins,
  parseReturnPath,
  parseWalletPageRequest,
  walletLinkedMessage,
  walletUnlinkedMessage,
} from "@/utils/walletLink";

const ALLOWED_OPENER_ORIGINS = parseAllowedOrigins(
  import.meta.env.VITE_WALLET_LINK_ALLOWED_ORIGINS,
);

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const user = computed(() => authStore.user);
const request = computed(() => parseWalletPageRequest(route.query));
const isPopup = Boolean(window.opener);

const openerOrigin = computed(() => {
  const { origin } = route.query;
  return typeof origin === "string" ? origin : undefined;
});

function onLinked(link: WalletLink) {
  notifyTrader(walletLinkedMessage(link));
  leavePage("Your wallet is now linked to your Globe & Citizen account.");
}

function onUnlinked(address: string) {
  notifyTrader(walletUnlinkedMessage(address));
  leavePage("Your wallet is no longer linked to your Globe & Citizen account.");
}

function notifyTrader(message: WalletOpenerMessage) {
  notifyOpener({
    opener: window.opener,
    origin: openerOrigin.value,
    allowedOrigins: ALLOWED_OPENER_ORIGINS,
    message,
  });
}

/**
 * Once done, a page goes back where the user was. A popup is left to the app
 * that opened it, which closes it on the message: a page never closes a window
 * itself, which could take the user's browser down with it.
 */
function leavePage(successMessage: string) {
  if (isPopup) return;
  toast(successMessage, { type: "success" });
  void router.replace(parseReturnPath(route.query.returnTo));
}
</script>
