import { AUDIT_STALE_TIME_MS } from "@botops/src/constants/read-model";
import { audit } from "@botops/src/lib/api/audit";
import type { AuditEntry } from "@botops/src/types/audit-entry";
import { useQuery } from "@tanstack/react-query";

export const auditKeys = {
  all: ["audit"] as const,
  list: (cursor: AuditEntry["when"] | null) =>
    [...auditKeys.all, "list", cursor] as const,
};

// The log only moves when an operator does something, so it is not polled — commands invalidate it.
export const useAudit = (cursor: AuditEntry["when"] | null) =>
  useQuery({
    queryKey: auditKeys.list(cursor),
    queryFn: () => audit.list(cursor),
    staleTime: AUDIT_STALE_TIME_MS,
  });
