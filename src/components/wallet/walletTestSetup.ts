import { mount, RouterLinkStub } from "@vue/test-utils";
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import { createPinia } from "pinia";
import type { Component } from "vue";
import type { UserType } from "@/models/Auth";
import type { WalletLink } from "@/models/Wallet";
import { useAuthStore } from "@/store/authStore";

export const WALLET = "0xF39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
export const OTHER_WALLET = "0x70997970c51812dc3a010c7d01b50e0d17dc79c8";

export const SIGNED_IN_USER = { id: 42, username: "jdoe" } as UserType;

export const LINK: WalletLink = {
  user_id: SIGNED_IN_USER.id,
  username: SIGNED_IN_USER.username,
  display_name: "Jane Doe",
  wallet_address: WALLET.toLowerCase(),
  linked_at: "2026-12-02T12:00:00Z",
};

/** Mounts a wallet component for a signed-in user, with its plugins. */
export function mountSignedIn(
  component: Component,
  props: Record<string, unknown> = {},
) {
  const pinia = createPinia();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = mount(component, {
    props,
    attachTo: document.body,
    global: {
      plugins: [pinia, [VueQueryPlugin, { queryClient }]],
      stubs: { RouterLink: RouterLinkStub },
    },
  });
  useAuthStore(pinia).setUser(SIGNED_IN_USER);
  return wrapper;
}
