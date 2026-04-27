import { useQuery } from "@tanstack/react-query";
import { transactions } from "@web/src/lib/api/transactions";

const transactionKeys = {
  all: ["transactions"] as const,
  user: () => [...transactionKeys.all, "user"] as const,
};

export const useUserTransactionsQuery = () => {
  return useQuery({
    queryKey: transactionKeys.user(),
    queryFn: transactions.getUserTransactions,
    staleTime: 5 * 60 * 1000,
  });
};
