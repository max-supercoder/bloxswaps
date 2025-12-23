import { useQuery } from "@tanstack/react-query";

import { apiService } from "../../lib/api";
import { ApiError } from "../../lib/api/instance";
import { useAuthStore } from "../../stores/auth";
import { useInventoryStore } from "../../stores/inventory";
import { useInventoryRequestPolling } from "./useInventoryRequestPolling";

export const useActiveInventoryRequestQuery = () => {
  const { isAuthenticated } = useAuthStore();
  const { setInventoryRequest } = useInventoryStore();
  const { startPolling } = useInventoryRequestPolling();

  return useQuery({
    queryKey: ["activeInventoryRequest"],
    queryFn: () => apiService.inventory.getRequest(),
    enabled: isAuthenticated,
    onSuccess: (data) => {
      setInventoryRequest(data);
      if (data && !data.inventoryRequest.completedAt) {
        startPolling();
      }
    },
    onError: () => {
      setInventoryRequest(null);
    },
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      return failureCount < 2;
    },
  });
};
