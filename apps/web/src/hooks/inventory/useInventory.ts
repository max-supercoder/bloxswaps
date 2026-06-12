import type { InventoryRequestBotResponseDto } from "@bloxswaps/dto";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiService } from "../../lib/api";
import { useInventoryStore } from "../../stores/inventory";

export function useFetchUserInventory() {
  const { setUserInventory } = useInventoryStore();

  const {
    refetch,
    isFetching,
    data: userInventory,
  } = useQuery({
    queryKey: ["user-inventory"],
    queryFn: async () => {
      const fetchedUserInventory = await apiService.inventory.get();
      setUserInventory(fetchedUserInventory);
      return fetchedUserInventory;
    },
    enabled: false,
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
  });

  return {
    fetchUserInventory: refetch,
    isFetching,
    userInventory,
  };
}

export function useMakeInventoryRequest(
  onSuccess: (data: InventoryRequestBotResponseDto) => void,
  onError: (error: Error) => void,
) {
  return useMutation<InventoryRequestBotResponseDto, Error, void>({
    mutationFn: async () => {
      const success = await apiService.inventory.request();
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
