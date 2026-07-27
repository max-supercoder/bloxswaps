import { operator } from "@botops/src/lib/api/operator";
import { useQuery } from "@tanstack/react-query";

const OPERATOR_QUERY_KEY = ["operator"] as const;

// Cloudflare Access sessions last 24h and the role never changes inside one, so this is read once
// and kept — a refetch would only ever return the same identity.
export const useOperator = () =>
  useQuery({
    queryKey: OPERATOR_QUERY_KEY,
    queryFn: operator.get,
    staleTime: Number.POSITIVE_INFINITY,
  });
