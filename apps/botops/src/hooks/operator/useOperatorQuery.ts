import { operator } from "@botops/src/lib/api/operator";
import { useQuery } from "@tanstack/react-query";

const OPERATOR_QUERY_KEY = ["operator"] as const;

// The role never changes inside a session, so this is read once and kept
export const useOperator = () =>
  useQuery({
    queryKey: OPERATOR_QUERY_KEY,
    queryFn: operator.get,
    staleTime: Number.POSITIVE_INFINITY,
  });
