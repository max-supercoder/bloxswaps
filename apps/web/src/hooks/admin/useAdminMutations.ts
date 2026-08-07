import type { ItemDetails, Price, User } from "@bloxswaps/database";
import type {
  BanUserRequestDto,
  CreateGiveawayRequestDto,
  CreateItemGroupRequestDto,
  GiveawayResponseDto,
  IncrementUserBalanceRequestDto,
  ItemGroupResponseDto,
  SettingRequestResponseDto,
  UpdateGiveawayRequestDto,
  UpdateItemGroupRequestDto,
  UserBalanceResponseDto,
} from "@bloxswaps/dto";
import { toast } from "@heroui/react";
import {
  type QueryClient,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";
import { useAdminStore } from "@web/src/stores/admin";
import type { AdminSearchResultRobloxUser } from "@web/src/types/admin";
import { giveawayKeys } from "../giveaway/useGiveawayQueries";
import { adminGiveawayKeys } from "./useAdminGiveawaysQuery";
import { adminItemGroupKeys } from "./useAdminItemGroupsQuery";
import { ADMIN_SETTINGS_QUERY_KEY } from "./useAdminSettingsQuery";
import { adminUserKeys } from "./useUserBalanceQuery";

const onError = (error: unknown) => {
  console.error(error);
  toast.danger(error instanceof Error ? error.name : "Action Failed", {
    description: error instanceof Error ? error.message : "Unknown error",
  });
};

type OnBalanceUpdateSuccessParams = {
  queryClient: QueryClient;
  robloxUserId: User["robloxUserId"];
  updatedBalance: UserBalanceResponseDto;
  setBalanceAmount: (amount: string) => void;
  selectedUserName: AdminSearchResultRobloxUser["username"];
};

const onBalanceUpdateSuccess = ({
  queryClient,
  robloxUserId,
  updatedBalance,
  setBalanceAmount,
  selectedUserName,
}: OnBalanceUpdateSuccessParams) => {
  // The mutation returns the new balance, so write it straight into the cache — otherwise the
  // selection bar keeps showing the pre-mutation number for its 30s staleTime.
  queryClient.setQueryData(adminUserKeys.balance(robloxUserId), updatedBalance);
  setBalanceAmount("0");
  toast.success("Balance updated", {
    description: ` ${selectedUserName}'s balance is now ${updatedBalance.siteBalance} coins`,
  });
};

export function useAddBalance() {
  // Above the throw below — hooks must run unconditionally.
  const queryClient = useQueryClient();
  const { selectedUser, setBalanceAmount } = useAdminStore();
  if (!selectedUser) throw new Error("No user selected");
  return useMutation({
    mutationFn: async (
      amount: IncrementUserBalanceRequestDto["siteBalanceIncrement"],
    ) => {
      return admin.incrementUserBalance(selectedUser.robloxUserId, amount);
    },
    onSuccess: (data) =>
      onBalanceUpdateSuccess({
        queryClient,
        robloxUserId: selectedUser.robloxUserId,
        updatedBalance: data,
        setBalanceAmount,
        selectedUserName: selectedUser.username,
      }),
    onError,
  });
}

export function useSubtractBalance() {
  const queryClient = useQueryClient();
  const { selectedUser, setBalanceAmount } = useAdminStore();
  if (!selectedUser) throw new Error("No user selected");

  return useMutation({
    mutationFn: async (
      amount: IncrementUserBalanceRequestDto["siteBalanceIncrement"],
    ) => {
      return admin.incrementUserBalance(selectedUser.robloxUserId, -amount);
    },
    onSuccess: (data) =>
      onBalanceUpdateSuccess({
        queryClient,
        robloxUserId: selectedUser.robloxUserId,
        updatedBalance: data,
        setBalanceAmount,
        selectedUserName: selectedUser.username,
      }),
    onError,
  });
}

export function useBanUser() {
  const { selectedUser } = useAdminStore();
  if (!selectedUser) throw new Error("No user selected");

  return useMutation({
    mutationFn: async (reason?: BanUserRequestDto["reason"]) => {
      return admin.banUser(selectedUser.robloxUserId, reason);
    },
    onSuccess: () => {
      toast.success("Action successful", {
        description: "User has been banned.",
      });
    },
    onError,
  });
}

export function useUnbanUser() {
  const { selectedUser } = useAdminStore();
  if (!selectedUser) throw new Error("No user selected");

  return useMutation({
    mutationFn: async () => {
      return admin.unbanUser(selectedUser.robloxUserId);
    },
    onSuccess: () => {
      toast.success("Action successful", {
        description: "User has been unbanned.",
      });
    },
    onError,
  });
}

export function useRescrapePrices() {
  return useMutation({
    mutationFn: () => admin.rescrapePrices(),
    onSuccess: () => {
      toast.success("Action successful", {
        description:
          "Prices are going be rescraped and refreshed within a few minutes",
      });
    },
    onError,
  });
}

export function useUpdateManualPrice() {
  return useMutation({
    mutationFn: ({
      itemDetailsId,
      manualPrice,
    }: {
      itemDetailsId: ItemDetails["id"];
      manualPrice: ItemDetails["manualPrice"];
    }) => admin.updateItemManualPrice(itemDetailsId, manualPrice),
    onSuccess: (_, { manualPrice }) => {
      toast.success("Manual price updated", {
        description: manualPrice
          ? "Item will no longer be updated by scrapes"
          : "Item will be updated by the next scrape",
      });
    },
    onError,
  });
}

export function useUpdateStockLimit() {
  return useMutation({
    mutationFn: ({
      itemDetailsId,
      stockLimit,
    }: {
      itemDetailsId: ItemDetails["id"];
      stockLimit: ItemDetails["stockLimit"];
    }) => admin.updateItemStockLimit(itemDetailsId, stockLimit),
    onSuccess: (_, { stockLimit }) => {
      toast.success("Stock limit updated", {
        description: `Deposits for this item are now capped at ${stockLimit}`,
      });
    },
    onError,
  });
}

export function useCreatePrice() {
  return useMutation({
    mutationFn: (data: {
      itemDetailsId: ItemDetails["id"];
      // marketPrice/buyPrice/sellPrice are Decimal columns sent over the wire as numbers
      marketPrice: number;
      buyPrice: number;
      sellPrice: number;
      demand: NonNullable<Price["demand"]>;
    }) => admin.createPrice(data),
    onSuccess: () => {
      toast.success("Price created", {
        description: "New price has been set for this item",
      });
    },
    onError,
  });
}

export function useCreateGiveaway() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateGiveawayRequestDto) => admin.createGiveaway(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: giveawayKeys.all });
      queryClient.invalidateQueries({ queryKey: adminGiveawayKeys.all });
      toast.success("Giveaway created", {
        description:
          "It's scheduled and will draw winners automatically when it ends.",
      });
    },
    onError,
  });
}

export function useUpdateGiveaway() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      giveawayId,
      data,
    }: {
      giveawayId: GiveawayResponseDto["id"];
      data: UpdateGiveawayRequestDto;
    }) => admin.updateGiveaway(giveawayId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: giveawayKeys.all });
      queryClient.invalidateQueries({ queryKey: adminGiveawayKeys.all });
      toast.success("Giveaway updated", {
        description: "Your changes have been saved.",
      });
    },
    onError,
  });
}

export function useToggleTradingStatus() {
  return useMutation({
    mutationFn: (active: SettingRequestResponseDto["trade.active"]) =>
      admin.updateSettings({ "trade.active": active }),
    onSuccess: (_, active) => {
      toast.success("Trading status updated", {
        description: active
          ? "Trading has been enabled"
          : "Trading has been disabled",
      });
    },
    onError,
  });
}

/** CMS publishing rules from the Settings screen. Keyed so one hook serves every toggle. */
export function useUpdateContentSetting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (settings: Partial<SettingRequestResponseDto>) =>
      admin.updateSettings(settings),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ADMIN_SETTINGS_QUERY_KEY });
      toast.success("Setting saved");
    },
    onError,
  });
}

export function useCreateItemGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateItemGroupRequestDto) => admin.createItemGroup(dto),
    onSuccess: (group) => {
      queryClient.invalidateQueries({ queryKey: adminItemGroupKeys.all });
      toast.success("Group created", {
        description: `"${group.name}" will now show as similar items`,
      });
    },
    onError,
  });
}

export function useUpdateItemGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      dto,
    }: {
      id: ItemGroupResponseDto["id"];
      dto: UpdateItemGroupRequestDto;
    }) => admin.updateItemGroup(id, dto),
    onSuccess: (group) => {
      queryClient.invalidateQueries({ queryKey: adminItemGroupKeys.all });
      toast.success("Group updated", {
        description: `"${group.name}" has been saved`,
      });
    },
    onError,
  });
}

export function useDeleteItemGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: ItemGroupResponseDto["id"]) => admin.deleteItemGroup(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminItemGroupKeys.all });
      toast.success("Group deleted", {
        description: "The similar items group has been removed",
      });
    },
    onError,
  });
}

export function useUpdateSpread() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (spread: SettingRequestResponseDto["price.spread"]) =>
      admin.updateSettings({ "price.spread": spread }),
    onSuccess: (_, spread) => {
      queryClient.invalidateQueries({ queryKey: ADMIN_SETTINGS_QUERY_KEY });
      toast.success("Price spread updated", {
        description: `New prices will use a ${Number((spread * 100).toFixed(2))}% spread`,
      });
    },
    onError,
  });
}

export function useToggleInventoryRequests() {
  return useMutation({
    mutationFn: (
      enabled: SettingRequestResponseDto["inventory.requestsEnabled"],
    ) => admin.updateSettings({ "inventory.requestsEnabled": enabled }),
    onSuccess: (_, enabled) => {
      toast.success("Inventory requests updated", {
        description: enabled
          ? "Inventory requests have been enabled"
          : "Inventory requests have been disabled",
      });
    },
    onError,
  });
}
