import type { AuditPayload } from "@botops/src/types/api-payload";
import type { AuditEntry } from "@botops/src/types/audit-entry";
import { api, handleError } from "./instance";

// `cursor` is the `when` of the oldest entry already on screen — pages backwards through the log.
const list = async (cursor: AuditEntry["when"] | null) => {
  try {
    const { data } = await api.get<ApiResponse<AuditPayload>>("/audit", {
      params: cursor ? { cursor } : undefined,
    });
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to load the audit log");
  }
};

export const audit = { list };
