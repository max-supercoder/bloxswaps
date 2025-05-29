import { InventoryRequestBotResponseDto } from '@bloxswaps/dto';
import { useMutation, useQuery } from '@tanstack/react-query';
import { getInventoryRequest, getUserInventory, makeInventoryRequest } from '../lib/api';
import { useAuthStore } from '../stores/auth';

export function useFetchUserInventory() {
  const isQueryEnabled = useAuthStore((state) => state.isAuthenticated && !state.isLoading);

  return useQuery({
    queryKey: ['userInventory'],
    queryFn: async () => {
      try {
        const fetchedUserInventory = await getUserInventory();
        if (!fetchedUserInventory) {
          return [];
        }
        return fetchedUserInventory;
      } catch (error) {
        throw new Error((error as Error).message || 'Failed to fetch user inventory');
      }
    },
    enabled: isQueryEnabled,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

export function useMakeInventoryRequest(
  onSuccess: (data: InventoryRequestBotResponseDto) => void,
  onError: (error: Error) => void
) {
  return useMutation<InventoryRequestBotResponseDto, Error, void>({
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
    retry: 1,
  });
}

export function useGetInventoryRequest() {
  const isQueryEnabled = useAuthStore((state) => state.isAuthenticated && !state.isLoading);
  return useQuery({
    queryKey: ['inventoryRequest'],
    queryFn: async () => {
      const fetchedInventoryRequest = await getInventoryRequest();
      return fetchedInventoryRequest;
    },
    enabled: isQueryEnabled,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
