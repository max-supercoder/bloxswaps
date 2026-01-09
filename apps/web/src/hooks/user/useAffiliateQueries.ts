import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { affiliate } from '@web/src/lib/api/affiliate';
import { useAuthStore } from '@web/src/stores/auth';

const affiliateKeys = {
  all: ['affiliate'] as const,
  stats: () => [...affiliateKeys.all, 'stats'] as const,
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

export const useAffiliateProgressQuery = () => {
  const { isAuthenticated } = useAuthStore();

  return useQuery({
    queryKey: ['affiliateProgress'],
    queryFn: affiliate.getProgress,
    enabled: isAuthenticated,
    refetchOnWindowFocus: false,
    staleTime: 60 * 1000, // 1 minute
  });
};

export const useGetAppliedAffiliateCode = () => {
  const { isAuthenticated } = useAuthStore();

  const { data } = useQuery({
    queryKey: ['affiliateCode'],
    queryFn: affiliate.getAppliedCode,
    enabled: isAuthenticated,
    refetchOnWindowFocus: false,
    staleTime: 60 * 1000, // 1 minute
  });

  return data?.code;
};
