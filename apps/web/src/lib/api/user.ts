import Decimal from "decimal.js";
import type {
  PublicProfileSettingApiResponse,
  UserBalanceApiResponse,
  UserProfileApiResponse,
} from "../../@types/api.responses";
import { api, handleError } from "./instance";

export const user = {
  getBalance: async () => {
    try {
      const response =
        await api.get<UserBalanceApiResponse>("/account/balance");
      return new Decimal(response.data.data.siteBalance);
    } catch (error) {
      throw handleError(error, "Failed to fetch user balance");
    }
  },
  getProfile: async () => {
    const response = await api.get<UserProfileApiResponse>("/account/profile");
    return response.data.data;
  },
  getPublicProfile: async (username: string) => {
    const response = await api.get<UserProfileApiResponse>(
      `/users/${username}`,
    );
    return response.data.data;
  },
  getPublicProfileSetting: async () => {
    const response = await api.get<PublicProfileSettingApiResponse>(
      "/account/profile/public",
    );
    return response.data.data;
  },
  updatePublicProfile: async (publicProfile: boolean) => {
    const response = await api.patch<PublicProfileSettingApiResponse>(
      "/account/profile/public",
      { publicProfile },
    );
    return response.data.data;
  },
};
