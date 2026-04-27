import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { affiliate } from "@web/src/lib/api/affiliate";
import { useAuthStore } from "@web/src/stores/auth";

const affiliateKeys = {
  all: ["affiliate"] as const,
  stats: () => [...affiliateKeys.all, "stats"] as const,
  progress: () => [...affiliateKeys.all, "progress"] as const,
  appliedCode: () => [...affiliateKeys.all, "appliedCode"] as const,
};

export const useAffiliateStats = () => {
  return useQuery({
    queryKey: affiliateKeys.stats(),
    queryFn: affiliate.getStats,
  });
};

export const useClaimAffiliate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: affiliate.claim,
    onSuccess: (data) => {
      queryClient.setQueryData(affiliateKeys.stats(), data);
    },
  });
};

export const useUpdateAffiliateCode = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: affiliate.updateCode,
    onSuccess: (data) => {
      queryClient.setQueryData(affiliateKeys.stats(), data);
    },
  });
};

export const useApplyAffiliateCode = () => {
  const queryClient = useQueryClient();
  const setAppliedCode = useAuthStore((s) => s.setAppliedCode);
  return useMutation({
    mutationFn: affiliate.applyAffiliateCode,
    onSuccess: (data) => {
      if (data?.code) {
        setAppliedCode(data.code);
        queryClient.setQueryData(affiliateKeys.appliedCode(), data);
      }
    },
  });
};

export const useAffiliateProgressQuery = () => {
  const { isAuthenticated } = useAuthStore();

  return useQuery({
    queryKey: affiliateKeys.progress(),
    queryFn: affiliate.getProgress,
    enabled: isAuthenticated,
    refetchOnWindowFocus: false,
    staleTime: 60 * 1000,
  });
};

export const useGetAppliedAffiliateCode = () => {
  const { isAuthenticated } = useAuthStore();

  const { data } = useQuery({
    queryKey: affiliateKeys.appliedCode(),
    queryFn: affiliate.getAppliedCode,
    enabled: isAuthenticated,
    refetchOnWindowFocus: false,
    staleTime: 60 * 1000,
  });

  return data?.code;
};
