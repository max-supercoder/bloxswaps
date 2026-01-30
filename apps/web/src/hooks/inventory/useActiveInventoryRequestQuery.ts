import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { apiService } from "../../lib/api";
import { ApiError } from "../../lib/api/instance";
import { useAuthStore } from "../../stores/auth";
import { useInventoryStore } from "../../stores/inventory";
import { useInventoryRequestPolling } from "./useInventoryRequestPolling";

export const useActiveInventoryRequestQuery = () => {
  const { isAuthenticated } = useAuthStore();
  const { setInventoryRequest } = useInventoryStore();
  const { startPolling } = useInventoryRequestPolling();

  const queryResult = useQuery({
    queryKey: ["activeInventoryRequest"],
    queryFn: () => apiService.inventory.getRequest(),
    enabled: isAuthenticated,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      return failureCount < 2;
    },
  });

  const { isSuccess, isError, data } = queryResult;

  useEffect(() => {
    if (isSuccess && data) {
      setInventoryRequest(data);
      if (!data.inventoryRequest.completedAt) {
        startPolling();
      }
    }
  }, [isSuccess, setInventoryRequest, startPolling, data]);

  useEffect(() => {
    if (isError) {
      setInventoryRequest(null);
    }
  }, [isError, setInventoryRequest]);

  return queryResult;
};
