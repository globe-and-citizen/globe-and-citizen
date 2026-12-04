<template>
  <section class="mt-8" data-test="trading-wallet">
    <h5 class="text-black font-bold text-xl">Trading wallet</h5>
    <p class="text-xs text-[#8F8F8F] mt-1">
      The wallet you trade with, linked to your account for G&amp;C Trader.
    </p>

    <p v-if="isPending" class="py-4 text-sm" role="status">
      Loading your trading wallet…
    </p>

    <p
      v-else-if="error"
      class="py-4 text-sm text-red-600"
      role="alert"
      data-test="error"
    >
      {{ describeWalletApiError(error) }}
    </p>

    <div v-else-if="wallet" class="flex flex-wrap items-center gap-4 py-4">
      <div>
        <p
          class="font-mono"
          :title="wallet.wallet_address"
          data-test="wallet"
        >
          {{ shortenAddress(wallet.wallet_address) }}
        </p>
        <p class="text-xs text-[#8F8F8F] mt-1" data-test="linked-at">
          Linked on {{ dayjs(wallet.linked_at).format("MMMM D, YYYY") }}
        </p>
      </div>
      <Button
        variant="tertiary"
        :title="copied ? 'Copied' : 'Copy'"
        @click="copy(wallet.wallet_address)"
      />
      <Button
        size="small"
        variant="secondary"
        title="Unlink"
        class="ml-auto"
        data-test="unlink"
        @click="isConfirmOpen = true"
      />
    </div>

    <div v-else class="flex flex-wrap items-center gap-4 py-4">
      <p class="text-sm" data-test="no-wallet">
        No wallet is linked to your account.
      </p>
      <Button size="small" title="Link a wallet" :url="LINK_WALLET_URL" />
    </div>

    <Dialog :open="isConfirmOpen" @update:open="isConfirmOpen = $event">
      <DialogContent class="w-[90vw] max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Unlink trading wallet</DialogTitle>
          <DialogDescription>
            {{ wallet?.wallet_address }} will no longer be linked to your
            Globe &amp; Citizen account. You can link a wallet again at any
            time.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter class="flex-col-reverse sm:flex-row sm:gap-1 md:gap-2">
          <UiButton
            variant="outline"
            data-test="cancel-unlink"
            @click="isConfirmOpen = false"
          >
            Cancel
          </UiButton>
          <UiButton
            variant="destructive"
            :disabled="isUnlinking"
            data-test="confirm-unlink"
            @click="confirmUnlink"
          >
            Unlink
          </UiButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </section>
</template>

<script setup lang="ts">
import { ref } from "vue";
import dayjs from "dayjs";
import { useClipboard } from "@vueuse/core";
import { toast } from "vue3-toastify";
import Button from "@/components/Button.vue";
import { Button as UiButton } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useUnlinkWalletMutation,
  useUserWalletQuery,
} from "@/queries/wallet.queries";
import {
  PROFILE_SETTINGS_PATH,
  describeWalletApiError,
  shortenAddress,
} from "@/utils/walletLink";

const props = defineProps<{ userId: number }>();

/** After linking, the page comes back here. */
const LINK_WALLET_URL = `/link-wallet?returnTo=${encodeURIComponent(PROFILE_SETTINGS_PATH)}`;

const isConfirmOpen = ref(false);
const { copy, copied } = useClipboard();

const { data: wallet, isPending, error } = useUserWalletQuery(
  () => props.userId,
);
const { mutate: unlink, isPending: isUnlinking } = useUnlinkWalletMutation(
  () => props.userId,
);

function confirmUnlink() {
  unlink(undefined, {
    onSuccess: () => {
      isConfirmOpen.value = false;
      toast("Your trading wallet is unlinked.", { type: "success" });
    },
    onError: (unlinkError) => {
      toast(describeWalletApiError(unlinkError), { type: "error" });
    },
  });
}
</script>
