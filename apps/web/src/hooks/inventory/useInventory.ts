import type { InventoryRequestBotResponseDto } from "@bloxswaps/dto";
import { useMutation } from "@tanstack/react-query";
import { apiService } from "../../lib/api";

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
