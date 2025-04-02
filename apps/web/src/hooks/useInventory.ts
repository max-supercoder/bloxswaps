import { useQuery } from '@tanstack/react-query';
import { UserInventoryItem } from '@web/src/app/action.types';
import api from '../lib/api';
import { useAuthStore } from '../stores/auth';

export function useUserInventory() {
  return useQuery({
    queryKey: ['userInventory'],
    queryFn: async () => {
      const authStore = useAuthStore.getState();
      const { isAuthenticated, isLoading } = authStore;
      try {
        if (!isAuthenticated || isLoading) {
          return [];
        }
        const { data } = await api.get('inventory/user');
        if (!data || !data.success) {
          throw new Error('Failed to fetch user inventory');
        }
        return data.data as UserInventoryItem[];
      } catch (error) {
        throw new Error((error as Error).message || 'Failed to fetch user inventory');
      }
    },
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

export function useSiteInventory() {
  return useQuery({
    queryKey: ['siteInventory'],
    queryFn: async () => {
      try {
        // Direct API call since it's a public endpoint
        const { data } = await api.get('inventory');
        if (!data || !data.success) {
          throw new Error('Failed to fetch site inventory');
        }
        return data.data;
      } catch (error) {
        throw new Error('Failed to fetch site inventory');
      }
    },
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
