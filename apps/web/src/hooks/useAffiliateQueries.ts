import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { affiliate } from '@web/src/lib/api/affiliate';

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
