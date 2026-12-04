import { useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";
import { computed, toValue, type MaybeRefOrGetter } from "vue";
import { getUserWallet, unlinkWallet } from "@/api/wallet";

const userWalletQueryKey = (userId: number) => ["userWallet", userId] as const;

/**
 * The wallet linked to a G&C account, `null` when it has none.
 *
 * @endpoint GET /users/by-id/{userID}/wallet
 */
export const useUserWalletQuery = (userId: MaybeRefOrGetter<number>) =>
  useQuery({
    queryKey: computed(() => userWalletQueryKey(toValue(userId))),
    queryFn: () => getUserWallet(toValue(userId)),
  });

/** Returns a function that refetches an account's wallet after a change. */
export const useRefreshUserWallet = () => {
  const queryClient = useQueryClient();
  return (userId: number) =>
    queryClient.invalidateQueries({ queryKey: userWalletQueryKey(userId) });
};

/**
 * Unlinks the signed-in account's wallet, then refreshes it in the
 * background, so the mutation settles before the refetch does.
 *
 * @endpoint DELETE /users/me/wallet
 */
export const useUnlinkWalletMutation = (userId: MaybeRefOrGetter<number>) => {
  const refreshUserWallet = useRefreshUserWallet();
  return useMutation({
    mutationFn: unlinkWallet,
    onSuccess: () => {
      refreshUserWallet(toValue(userId));
    },
  });
};
