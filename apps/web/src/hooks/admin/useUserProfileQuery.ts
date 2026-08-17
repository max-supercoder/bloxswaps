import { useQuery } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";
import { useAdminStore } from "@web/src/stores/admin";

export const useUserProfileQuery = () => {
  const { selectedUser } = useAdminStore();

  return useQuery({
    queryKey: ["admin", "userProfile", selectedUser?.robloxUserId] as const,
    queryFn: () => {
      if (!selectedUser) throw new Error("No user selected");
      return admin.fetchUserProfile(selectedUser.robloxUserId);
    },
    enabled: !!selectedUser,
    retry: false,
  });
};
