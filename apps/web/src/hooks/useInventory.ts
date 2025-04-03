import { useMutation, useQuery } from '@tanstack/react-query';
import { getSiteInventory, getUserInventory, makeInventoryRequest } from '../lib/api';
import { useAuthStore } from '../stores/auth';

export function useFetchUserInventory() {
  return useQuery({
    queryKey: ['userInventory'],
    queryFn: async () => {
      const authStore = useAuthStore.getState();
      const { isAuthenticated, isLoading } = authStore;
      console.log(`Calling useUserInventory`);
      try {
        if (!isAuthenticated || isLoading) {
          return [];
        }
        const userInventory = await getUserInventory();
        if (!userInventory) {
          throw new Error('Failed to fetch user inventory');
        }
        return userInventory;
      } catch (error) {
        throw new Error((error as Error).message || 'Failed to fetch user inventory');
      }
    },
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

export function useFetchSiteInventory() {
  return useQuery({
    queryKey: ['siteInventory'],
    queryFn: async () => {
      try {
        const siteInventory = await getSiteInventory();

        if (!siteInventory) {
          throw new Error('Failed to fetch site inventory');
        }
        return siteInventory;
      } catch (error) {
        throw new Error('Failed to fetch site inventory');
      }
    },
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

export function useMakeInventoryRequest(
  onSuccess: (data: any) => void,
  onError: (error: Error) => void
) {
  return useMutation({
    mutationFn: async () => {
      const success = await makeInventoryRequest();
      return success;
    },
    onSuccess: (data) => {
      onSuccess(data);
    },
    onError: (error) => {
      onError(error as Error);
    },
  });
}
