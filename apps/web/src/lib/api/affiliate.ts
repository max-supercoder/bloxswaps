import type {
  AffiliateCodeResponseDto,
  AffiliateProgressResponseDto,
  AffiliateStatsResponseDto,
} from "@bloxswaps/dto";
import { api, handleError } from "./instance";

export const affiliate = {
  getProgress: async () => {
    try {
      const response = await api.get<{ data: AffiliateProgressResponseDto }>(
        "/affiliate/progress",
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch affiliate progress");
    }
  },
  getStats: async () => {
    try {
      const response = await api.get<{ data: AffiliateStatsResponseDto }>(
        "/affiliate/stats",
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch affiliate stats");
    }
  },
  claim: async () => {
    try {
      const response = await api.post<{ data: AffiliateStatsResponseDto }>(
        "/affiliate/claim",
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to claim affiliate income");
    }
  },
  getOwnedCode: async () => {
    try {
      const response = await api.get<{ data: AffiliateCodeResponseDto }>(
        "/affiliate/codes/owned",
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch owned affiliate code");
    }
  },
  updateCode: async (code: AffiliateCodeResponseDto["code"]) => {
    try {
      const response = await api.post<{ data: AffiliateCodeResponseDto }>(
        "/affiliate/codes/owned",
        {
          code,
        },
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to update affiliate code");
    }
  },
  applyAffiliateCode: async (code: AffiliateCodeResponseDto["code"]) => {
    try {
      const response = await api.patch<{ data: AffiliateCodeResponseDto }>(
        "/affiliate/codes/applied",
        {
          code,
        },
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to apply affiliate code");
    }
  },
  getAppliedCode: async () => {
    try {
      const response = await api.get<{ data: AffiliateCodeResponseDto }>(
        "/affiliate/codes/applied",
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to get applied code");
    }
  },
};
