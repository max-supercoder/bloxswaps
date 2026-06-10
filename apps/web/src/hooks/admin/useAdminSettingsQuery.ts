import { useQuery } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";

export const ADMIN_SETTINGS_QUERY_KEY = ["adminSettings"] as const;

export function useAdminSettings() {
  return useQuery({
    queryKey: ADMIN_SETTINGS_QUERY_KEY,
    queryFn: () => admin.getSettings(),
    staleTime: 30 * 1000,
  });
}
