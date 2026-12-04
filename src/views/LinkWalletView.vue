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
          @unlinked="returnWith('unlinked')"
        />
        <LinkWalletPanel
          v-else
          :address="request.address"
          @linked="returnWith('linked')"
        />
      </template>

      <a
        v-if="returnTarget.kind === 'external'"
        :href="returnTarget.url"
        :class="CANCEL_CLASS"
        data-test="cancel"
      >
        Cancel
      </a>
      <RouterLink
        v-else
        :to="returnTarget.path"
        :class="CANCEL_CLASS"
        data-test="cancel"
      >
        Cancel
      </RouterLink>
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
import { useAuthStore } from "@/store/authStore";
import {
  type WalletLinkResult,
  addWalletResult,
  parseAllowedOrigins,
  parseReturnTarget,
  parseWalletPageRequest,
} from "@/utils/walletLink";

const ALLOWED_RETURN_ORIGINS = parseAllowedOrigins(
  import.meta.env.VITE_WALLET_LINK_ALLOWED_ORIGINS,
);

const SUCCESS_MESSAGES: Record<WalletLinkResult, string> = {
  linked: "Your wallet is now linked to your Globe & Citizen account.",
  unlinked: "Your wallet is no longer linked to your Globe & Citizen account.",
};

const CANCEL_CLASS =
  "mt-4 block text-center text-sm text-black-100 underline hover:text-secondary-black";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const user = computed(() => authStore.user);
const request = computed(() => parseWalletPageRequest(route.query));
const returnTarget = computed(() =>
  parseReturnTarget(route.query.returnTo, ALLOWED_RETURN_ORIGINS),
);

/** Sends the user back where they came from, telling another app the result in the URL. */
function returnWith(result: WalletLinkResult) {
  const target = returnTarget.value;
  if (target.kind === "external") {
    window.location.assign(addWalletResult(target.url, result));
    return;
  }
  toast(SUCCESS_MESSAGES[result], { type: "success" });
  void router.replace(target.path);
}
</script>
