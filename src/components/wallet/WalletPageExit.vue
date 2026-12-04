<template>
  <p v-if="isPopup">You can close this window.</p>
  <RouterLink v-else :to="PROFILE_SETTINGS_PATH" class="underline">
    Back to your profile
  </RouterLink>
</template>

<script setup lang="ts">
import { RouterLink } from "vue-router";

defineProps<{ isPopup: boolean }>();

const PROFILE_SETTINGS_PATH = "/profile/profile-settings";
</script>
