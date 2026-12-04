<template>
  <main class="flex min-h-screen items-center justify-center bg-white p-4">
    <section
      class="w-full max-w-[482px] rounded border border-gray-200 p-6 font-lato"
    >
      <component :is="logo" class="mb-6" />
      <h1 class="mb-2 text-xl font-bold text-secondary-black sm:text-2xl">
        Link your wallet
      </h1>

      <p
        v-if="request.mode === 'invalid'"
        class="text-sm text-red-600"
        role="alert"
      >
        This link has no valid wallet address. Start again from the app that
        sent you here.
      </p>

      <LinkWalletPanel
        v-else
        :address="request.address"
        :is-popup="isPopup"
        @linked="onLinked"
      />
    </section>
  </main>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import logo from "@/assets/logo.svg";
import LinkWalletPanel from "@/components/wallet/LinkWalletPanel.vue";
import type { WalletLink } from "@/models/Wallet";
import {
  type WalletOpenerMessage,
  notifyOpener,
  parseAllowedOrigins,
  parseWalletPageRequest,
  walletLinkedMessage,
} from "@/utils/walletLink";

const ALLOWED_OPENER_ORIGINS = parseAllowedOrigins(
  import.meta.env.VITE_WALLET_LINK_ALLOWED_ORIGINS,
);

const route = useRoute();

const request = computed(() => parseWalletPageRequest(route.query));
const isPopup = Boolean(window.opener);

const openerOrigin = computed(() => {
  const { origin } = route.query;
  return typeof origin === "string" ? origin : undefined;
});

function onLinked(link: WalletLink) {
  if (notifyTrader(walletLinkedMessage(link))) window.close();
}

function notifyTrader(message: WalletOpenerMessage): boolean {
  return notifyOpener({
    opener: window.opener,
    origin: openerOrigin.value,
    allowedOrigins: ALLOWED_OPENER_ORIGINS,
    message,
  });
}
</script>
