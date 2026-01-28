import { useMutation } from '@tanstack/react-query';
import { admin } from '@web/src/lib/api/admin';
import { useAdminStore } from '@web/src/stores/admin';

export function useAddBalance() {
  const { selectedUser, setBalanceAmount } = useAdminStore();

  return useMutation({
    mutationFn: async (amount: number) => {
      if (!selectedUser) throw new Error('No user selected');
      return admin.incrementUserBalance(selectedUser.username, amount);
    },
    onSuccess: () => {
      setBalanceAmount('');
    },
  });
}

export function useSubtractBalance() {
  const { selectedUser, setBalanceAmount } = useAdminStore();

  return useMutation({
    mutationFn: async (amount: number) => {
      if (!selectedUser) throw new Error('No user selected');
      return admin.incrementUserBalance(selectedUser.username, -amount);
    },
    onSuccess: () => {
      setBalanceAmount('');
    },
  });
}

export function useBanUser() {
  const { selectedUser } = useAdminStore();

  return useMutation({
    mutationFn: async (reason?: string) => {
      if (!selectedUser) throw new Error('No user selected');
      return admin.banUser(selectedUser.username, reason);
    },
  });
}

export function useUnbanUser() {
  const { selectedUser } = useAdminStore();

  return useMutation({
    mutationFn: async () => {
      if (!selectedUser) throw new Error('No user selected');
      return admin.unbanUser(selectedUser.username);
    },
  });
}

export function useRescrapePrices() {
  return useMutation({
    mutationFn: () => admin.rescrapePrices(),
  });
}
