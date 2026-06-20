import type {
  CreateItemGroupRequestDto,
  ItemGroupResponseDto,
  SettingRequestResponseDto,
  UpdateItemGroupRequestDto,
  UserBalanceResponseDto,
} from "@bloxswaps/dto";
import { toast } from "@heroui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";
import { useAdminStore } from "@web/src/stores/admin";
import { adminItemGroupKeys } from "./useAdminItemGroupsQuery";
import { ADMIN_SETTINGS_QUERY_KEY } from "./useAdminSettingsQuery";

const onError = (error: unknown) => {
  console.error(error);
  toast.danger(error instanceof Error ? error.name : "Action Failed", {
    description: error instanceof Error ? error.message : "Unknown error",
  });
};

type OnBalanceUpdateSuccessParams = {
  updatedSiteBalance: UserBalanceResponseDto["siteBalance"];
  setBalanceAmount: (string) => void;
  selectedUserName: string;
};

const onBalanceUpdateSuccess = ({
  updatedSiteBalance,
  setBalanceAmount,
  selectedUserName,
}: OnBalanceUpdateSuccessParams) => {
  setBalanceAmount("0");
  toast.success("Balance updated", {
    description: ` ${selectedUserName}'s balance is now ${updatedSiteBalance} coins`,
  });
};

export function useAddBalance() {
  const { selectedUser, setBalanceAmount } = useAdminStore();
  if (!selectedUser) throw new Error("No user selected");
  return useMutation({
    mutationFn: async (amount: number) => {
      return admin.incrementUserBalance(selectedUser.username, amount);
    },
    onSuccess: (data) => {
      onBalanceUpdateSuccess({
        selectedUserName: selectedUser?.username,
        setBalanceAmount: setBalanceAmount,
        updatedSiteBalance: data.siteBalance,
      });
    },
    onError,
  });
}

export function useSubtractBalance() {
  const { selectedUser, setBalanceAmount } = useAdminStore();
  if (!selectedUser) throw new Error("No user selected");

  return useMutation({
    mutationFn: async (amount: number) => {
      return admin.incrementUserBalance(selectedUser.username, -amount);
    },
    onSuccess: (data) => {
      onBalanceUpdateSuccess({
        selectedUserName: selectedUser?.username,
        setBalanceAmount: setBalanceAmount,
        updatedSiteBalance: data.siteBalance,
      });
    },
    onError,
  });
}

export function useBanUser() {
  const { selectedUser } = useAdminStore();
  if (!selectedUser) throw new Error("No user selected");

  return useMutation({
    mutationFn: async (reason?: string) => {
      return admin.banUser(selectedUser.username, reason);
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
      return admin.unbanUser(selectedUser.username);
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
      itemDetailsId: string;
      manualPrice: boolean;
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

export function useCreatePrice() {
  return useMutation({
    mutationFn: (data: {
      itemDetailsId: string;
      marketPrice: number;
      buyPrice: number;
      sellPrice: number;
      demand: number;
    }) => admin.createPrice(data),
    onSuccess: () => {
      toast.success("Price created", {
        description: "New price has been set for this item",
      });
    },
    onError,
  });
}

export function useToggleTradingStatus() {
  return useMutation({
    mutationFn: (active: boolean) =>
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
    mutationFn: (id: string) => admin.deleteItemGroup(id),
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
    mutationFn: (enabled: boolean) =>
      admin.updateSettings({ "inventory.requestsEnabled": enabled }),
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
