import { addToast } from "@heroui/react";
import { useMutation } from "@tanstack/react-query";
import type { UserBalanceApiResponse } from "@web/src/@types/api.responses";
import { admin } from "@web/src/lib/api/admin";
import { useAdminStore } from "@web/src/stores/admin";

const onError = (error: unknown) => {
  console.error(error);
  addToast({
    title: error instanceof Error ? error.name : "Action Failed",
    description: error instanceof Error ? error.message : "Unknown error",
    color: "danger",
  });
};

type OnBalanceUpdateSuccessParams = {
  updatedSiteBalance: UserBalanceApiResponse["data"]["siteBalance"];
  setBalanceAmount: (string) => void;
  selectedUserName: string;
};

const onBalanceUpdateSuccess = ({
  updatedSiteBalance,
  setBalanceAmount,
  selectedUserName,
}: OnBalanceUpdateSuccessParams) => {
  setBalanceAmount("0");
  addToast({
    title: "Balance updated",
    description: ` ${selectedUserName}'s balance is now ${updatedSiteBalance} coins`,
    color: "success",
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
        updatedSiteBalance: data.data.siteBalance,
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
        updatedSiteBalance: data.data.siteBalance,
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
      addToast({
        title: "Action successful",
        description: "User has been banned.",
        color: "success",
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
      addToast({
        title: "Action successful",
        description: "User has been unbanned.",
        color: "success",
      });
    },
    onError,
  });
}

export function useRescrapePrices() {
  return useMutation({
    mutationFn: () => admin.rescrapePrices(),
    onSuccess: () => {
      addToast({
        title: "Action successful",
        description:
          "Prices are going be rescraped and refreshed within a few minutes",
        color: "success",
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
      addToast({
        title: "Manual price updated",
        description: manualPrice
          ? "Item will no longer be updated by scrapes"
          : "Item will be updated by the next scrape",
        color: "success",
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
      addToast({
        title: "Price created",
        description: "New price has been set for this item",
        color: "success",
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
      addToast({
        title: "Trading status updated",
        description: active
          ? "Trading has been enabled"
          : "Trading has been disabled",
        color: "success",
      });
    },
    onError,
  });
}
