import type {
  CreateGiveawayRequestDto,
  UpdateGiveawayRequestDto,
  UserBalanceResponseDto,
} from "@bloxswaps/dto";
import { toast } from "@heroui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";
import { useAdminStore } from "@web/src/stores/admin";
import { giveawayKeys } from "../giveaway/useGiveawayQueries";
import { adminGiveawayKeys } from "./useAdminGiveawaysQuery";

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
      giveawayId: number;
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
