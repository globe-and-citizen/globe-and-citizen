<template>
  <dl class="mb-6 grid gap-3 text-sm">
    <div>
      <dt class="font-semibold">Globe &amp; Citizen account</dt>
      <dd data-test="account">{{ accountName }}</dd>
    </div>
    <div>
      <dt class="font-semibold">Wallet</dt>
      <dd class="font-mono" data-test="wallet">
        {{
          walletAddress
            ? shortenAddress(walletAddress)
            : "The active account of your wallet"
        }}
      </dd>
    </div>
  </dl>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useAuthStore } from "@/store/authStore";
import { shortenAddress } from "@/utils/walletLink";

defineProps<{ walletAddress?: string }>();

const authStore = useAuthStore();

const accountName = computed(() => {
  const user = authStore.user;
  return user?.layer8_metadata?.display_name || user?.username || "";
});
</script>
