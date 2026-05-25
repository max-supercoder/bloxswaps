import type {
  OwnProfileResponseDto,
  PublicProfileResponseDto,
  UserBalanceResponseDto,
  UserProfileResponseDto,
} from "@bloxswaps/dto";
import Decimal from "decimal.js";
import { api, handleError } from "./instance";

export const user = {
  getBalance: async () => {
    try {
      const response =
        await api.get<ApiResponse<UserBalanceResponseDto>>("/account/balance");
      return new Decimal(response.data.data.siteBalance);
    } catch (error) {
      throw handleError(error, "Failed to fetch user balance");
    }
  },
  getProfile: async () => {
    const response =
      await api.get<ApiResponse<OwnProfileResponseDto>>("/account/profile");
    return response.data.data;
  },
  getPublicProfile: async (username: string) => {
    const response = await api.get<ApiResponse<UserProfileResponseDto>>(
      `/users/${username}`,
    );
    return response.data.data;
  },
  getPublicProfileSetting: async () => {
    const response = await api.get<ApiResponse<PublicProfileResponseDto>>(
      "/account/profile/public",
    );
    return response.data.data;
  },
  updatePublicProfile: async (publicProfile: boolean) => {
    const response = await api.patch<ApiResponse<PublicProfileResponseDto>>(
      "/account/profile/public",
      { publicProfile },
    );
    return response.data.data;
  },
};
