import type { ImpersonatorScan } from "@botops/src/types/impersonator";
import { api, handleError } from "./instance";

// One lobby read per live bot, so the default 20s is nowhere near enough
const SCAN_TIMEOUT_MS = 180_000;

export const impersonators = {
  scan: async () => {
    try {
      const { data } = await api.post<ApiResponse<ImpersonatorScan>>(
        "/impersonators",
        {},
        { timeout: SCAN_TIMEOUT_MS },
      );
      return data.data;
    } catch (error) {
      throw handleError(error, "Failed to scan the lobbies");
    }
  },
};
