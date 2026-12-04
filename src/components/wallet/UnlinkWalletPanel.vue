<template>
  <div>
    <p class="mb-4 text-sm text-black-100 sm:text-base">
      Remove the link between this wallet and your Globe &amp; Citizen account.
      Nothing is sent from your wallet.
    </p>

    <WalletAccountDetails :wallet-address="address" />

    <p v-if="isChecking" class="text-sm" role="status">
      Checking your account…
    </p>

    <div
      v-else-if="isUnlinked"
      class="grid gap-2 text-sm text-green-700"
      role="status"
      data-test="success"
    >
      <p>
        {{
          isSuccess
            ? "This wallet is no longer linked to your Globe & Citizen account."
            : "This wallet is already unlinked from your Globe & Citizen account."
        }}
      </p>
      <WalletPageExit :is-popup="isPopup" />
    </div>

    <p
      v-else-if="checkError"
      class="text-sm text-red-600"
      role="alert"
      data-test="error"
    >
      {{ describeWalletApiError(checkError) }}
    </p>

    <p
      v-else-if="match === 'other'"
      class="text-sm text-red-600"
      role="alert"
      data-test="other-wallet"
    >
      Your Globe &amp; Citizen account is linked to another wallet,
      {{ linkedWallet?.wallet_address }}. Nothing was changed.
    </p>

    <template v-else>
      <button
        type="button"
        class="w-full rounded bg-black py-3 text-base font-bold text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="isUnlinking"
        @click="unlink()"
      >
        {{ isUnlinking ? "Unlinking…" : "Unlink this wallet" }}
      </button>
      <p
        v-if="unlinkError"
        class="mt-3 text-sm text-red-600"
        role="alert"
        data-test="error"
      >
        {{ describeWalletApiError(unlinkError) }}
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { whenever } from "@vueuse/core";
import {
  useUnlinkWalletMutation,
  useUserWalletQuery,
} from "@/queries/wallet.queries";
import { describeWalletApiError, matchLinkedWallet } from "@/utils/walletLink";
import WalletAccountDetails from "./WalletAccountDetails.vue";
import WalletPageExit from "./WalletPageExit.vue";

const props = defineProps<{
  address: string;
  userId: number;
  isPopup: boolean;
}>();
const emit = defineEmits<{ unlinked: [address: string] }>();

const {
  data: linkedWallet,
  isPending: isChecking,
  error: checkError,
} = useUserWalletQuery(() => props.userId);

const {
  mutate: unlink,
  isPending: isUnlinking,
  isSuccess,
  error: unlinkError,
} = useUnlinkWalletMutation(() => props.userId);

const match = computed(() =>
  linkedWallet.value === undefined
    ? "unknown"
    : matchLinkedWallet(linkedWallet.value, props.address),
);
const isUnlinked = computed(() => isSuccess.value || match.value === "none");

whenever(isUnlinked, () => emit("unlinked", props.address), {
  immediate: true,
  once: true,
});
</script>
