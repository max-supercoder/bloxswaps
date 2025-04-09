import { InventoryRequestResponseDto } from '@api/modules/inventory/dto/inventory-request-response.dto';
import { useMutation, useQuery } from '@tanstack/react-query';
import { getUserInventory, makeInventoryRequest } from '../lib/api';
import { useAuthStore } from '../stores/auth';
import { useProductsStore } from '../stores/products';
export function useFetchUserInventory() {
  return useQuery({
    queryKey: ['userInventory'],
    queryFn: async () => {
      const authStore = useAuthStore.getState();
      const { allItems } = useProductsStore.getState();

      const { isAuthenticated, isLoading } = authStore;
      console.log(`Calling useUserInventory`);
      try {
        if (!isAuthenticated || isLoading) {
          return [];
        }
        const fetchedUserInventory = await getUserInventory();
        if (!fetchedUserInventory) {
          throw new Error('Failed to fetch user inventory');
        }
        const userInventory = fetchedUserInventory
          .map((item) => {
            const itemData = allItems.find((i) => i.id === item.itemDetails.id);
            if (!itemData) return null;

            console.log({
              ...item,
              ...itemData,
            });
            return {
              ...item,
              ...itemData,
            };
          })
          .filter((item) => item !== null);
        return userInventory;
      } catch (error) {
        throw new Error((error as Error).message || 'Failed to fetch user inventory');
      }
    },
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

export function useMakeInventoryRequest(
  onSuccess: (data: InventoryRequestResponseDto) => void,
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
