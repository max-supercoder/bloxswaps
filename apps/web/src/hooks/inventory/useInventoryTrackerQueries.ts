import { MIN_MS } from "@bloxswaps/common";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { user } from "@web/src/lib/api/user";
import { useAuthStore } from "@web/src/stores/auth";

const ownProfileKeys = {
  all: ["account", "profile"] as const,
  publicSetting: () => [...ownProfileKeys.all, "public"] as const,
};

export const useOwnProfileQuery = () => {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return useQuery({
    queryKey: ownProfileKeys.all,
    queryFn: user.getProfile,
    enabled: isAuthenticated,
    staleTime: MIN_MS,
  });
};

export const usePublicProfileSettingQuery = () => {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return useQuery({
    queryKey: ownProfileKeys.publicSetting(),
    queryFn: user.getPublicProfileSetting,
    enabled: isAuthenticated,
  });
};

export const useUpdatePublicProfile = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: user.updatePublicProfile,
    onSuccess: (data) => {
      queryClient.setQueryData(ownProfileKeys.publicSetting(), data);
    },
  });
};
